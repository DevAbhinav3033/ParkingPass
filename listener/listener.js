const { JsonRpcProvider, Wallet, Contract, formatEther, parseEther } = require("ethers");
const abi = require("./ParkingPassABI.json");
const path = require("path");
const dotenv = require("dotenv");

// Load environment variables from project root
dotenv.config({ path: path.join(__dirname, '..', '.env') });

class ParkingPassListener {
    constructor() {
        this.provider = new JsonRpcProvider(process.env.RPC_HTTP);
        this.wallet = new Wallet(process.env.PRIVATE_KEY, this.provider);
        this.contract = new Contract(process.env.CONTRACT_ADDRESS, abi, this.wallet);
        
        // Configuration
        this.extensionThresholdMinutes = parseInt(process.env.EXTENSION_THRESHOLD_MINUTES) || 5;
        this.extensionDurationMinutes = parseInt(process.env.EXTENSION_DURATION_MINUTES) || 30;
        
        // Track scheduled extensions to avoid duplicates
        this.scheduledExtensions = new Map();
        
        // Polling interval for events
        this.pollingInterval = null;
        
        console.log("🚗 Parking Pass Listener Initialized");
        console.log("📡 Connected to:", process.env.RPC_HTTP);
        console.log("📝 Contract:", process.env.CONTRACT_ADDRESS);
        console.log("⏰ Extension threshold:", this.extensionThresholdMinutes, "minutes");
        console.log("⏱️  Extension duration:", this.extensionDurationMinutes, "minutes");
    }

    async start() {
        try {
            // Verify connection
            const network = await this.provider.getNetwork();
            const balance = await this.provider.getBalance(this.wallet.address);
            
            console.log("\n=== Connection Status ===");
            console.log("Network:", network.name, "(Chain ID:", network.chainId.toString() + ")");
            console.log("Wallet:", this.wallet.address);
            console.log("Balance:", formatEther(balance), "ETH");
            
            // Verify contract
            const passCounter = await this.contract.passCounter();
            console.log("Current pass counter:", passCounter.toString());
            
            // Set up event listeners
            this.setupEventListeners();
            
            console.log("\n🎧 Listening for events...\n");
            
        } catch (error) {
            console.error("❌ Failed to start listener:", error.message);
            process.exit(1);
        }
    }

    setupEventListeners() {
        // Use polling-based event listening to avoid Hardhat compatibility issues
        this.startEventPolling();
        
        // Handle provider errors
        this.provider.on("error", (error) => {
            console.error("🚨 Provider error:", error.message);
        });
    }

    async startEventPolling() {
        console.log("📡 Starting event polling...");
        
        let lastBlockNumber = await this.provider.getBlockNumber();
        
        // Poll for new events every 2 seconds
        this.pollingInterval = setInterval(async () => {
            try {
                const currentBlock = await this.provider.getBlockNumber();
                
                if (currentBlock > lastBlockNumber) {
                    // Check for new events in the new blocks
                    await this.checkForEvents(lastBlockNumber + 1, currentBlock);
                    lastBlockNumber = currentBlock;
                }
            } catch (error) {
                console.error("🚨 Error polling for events:", error.message);
            }
        }, 2000);
    }

    async checkForEvents(fromBlock, toBlock) {
        try {
            // Get PassCreated events
            const passCreatedFilter = this.contract.filters.PassCreated();
            const passCreatedEvents = await this.contract.queryFilter(passCreatedFilter, fromBlock, toBlock);
            
            for (const event of passCreatedEvents) {
                const args = event.args;
                console.log(`🎫 PassCreated Event:`);
                console.log(`  Pass ID: ${args.passId.toString()}`);
                console.log(`  Owner: ${args.owner}`);
                console.log(`  Expiry: ${new Date(Number(args.expiry) * 1000).toLocaleString()}`);
                console.log(`  Duration: ${Number(args.duration) / 60} minutes`);
                console.log(`  Credit: ${formatEther(args.creditWei)} ETH`);
                
                // Schedule automatic extension
                this.scheduleExtension(args.passId, args.expiry, args.creditWei);
            }
            
            // Get PassExtended events
            const passExtendedFilter = this.contract.filters.PassExtended();
            const passExtendedEvents = await this.contract.queryFilter(passExtendedFilter, fromBlock, toBlock);
            
            for (const event of passExtendedEvents) {
                const args = event.args;
                console.log(`🔄 PassExtended Event:`);
                console.log(`  Pass ID: ${args.passId.toString()}`);
                console.log(`  Owner: ${args.owner}`);
                console.log(`  New Expiry: ${new Date(Number(args.newExpiry) * 1000).toLocaleString()}`);
                console.log(`  Extended: ${Number(args.extendedSeconds) / 60} minutes`);
                
                // Cancel old extension and schedule new one
                this.cancelScheduledExtension(args.passId);
                
                // Get updated pass info for new credit amount
                const passInfo = await this.contract.getPass(args.passId);
                this.scheduleExtension(args.passId, args.newExpiry, passInfo.creditWei);
            }
        } catch (error) {
            console.error("🚨 Error checking for events:", error.message);
        }
    }

    scheduleExtension(passId, expiry, creditWei) {
        const passIdStr = passId.toString();
        const expiryTime = Number(expiry) * 1000; // Convert to milliseconds
        const thresholdTime = expiryTime - (this.extensionThresholdMinutes * 60 * 1000);
        const currentTime = Date.now();
        const timeUntilExtension = thresholdTime - currentTime;

        // Cancel any existing scheduled extension for this pass
        this.cancelScheduledExtension(passId);

        if (timeUntilExtension <= 0) {
            // Expiry is very soon, extend immediately
            console.log(`⚡ Pass ${passIdStr} expires soon, extending immediately...`);
            this.extendPass(passId, creditWei);
        } else {
            // Schedule extension
            console.log(`⏰ Scheduling extension for Pass ${passIdStr} in ${Math.round(timeUntilExtension / 1000 / 60)} minutes`);
            
            const timeoutId = setTimeout(() => {
                this.extendPass(passId, creditWei);
                this.scheduledExtensions.delete(passIdStr);
            }, timeUntilExtension);
            
            this.scheduledExtensions.set(passIdStr, timeoutId);
        }
    }

    cancelScheduledExtension(passId) {
        const passIdStr = passId.toString();
        const timeoutId = this.scheduledExtensions.get(passIdStr);
        
        if (timeoutId) {
            clearTimeout(timeoutId);
            this.scheduledExtensions.delete(passIdStr);
            console.log(`🚫 Cancelled scheduled extension for Pass ${passIdStr}`);
        }
    }

    async extendPass(passId, creditWei) {
        const passIdStr = passId.toString();
        
        try {
            console.log(`🔧 Attempting to extend Pass ${passIdStr}...`);
            
            // Check if pass is still valid and active
            const passInfo = await this.contract.getPass(passId);
            if (!passInfo.active) {
                console.log(`⚠️  Pass ${passIdStr} is no longer active, skipping extension`);
                return;
            }
            
            const currentCredit = passInfo.creditWei;
            const extensionCost = parseEther((this.extensionDurationMinutes * 0.001).toString()); // 0.001 ETH per minute
            
            console.log(`💰 Available credit: ${formatEther(currentCredit)} ETH`);
            console.log(`💸 Extension cost: ${formatEther(extensionCost)} ETH`);
            
            if (currentCredit < extensionCost) {
                console.log(`❌ Insufficient credit to extend Pass ${passIdStr}`);
                return;
            }
            
            // Extend the pass
            const tx = await this.contract.extendPass(passId, this.extensionDurationMinutes);
            console.log(`📡 Extension transaction sent: ${tx.hash}`);
            
            // Wait for confirmation
            const receipt = await tx.wait();
            console.log(`✅ Pass ${passIdStr} extended successfully! (Gas used: ${receipt.gasUsed.toString()})`);
            
        } catch (error) {
            console.error(`❌ Failed to extend Pass ${passIdStr}:`, error.message);
        }
    }

    async stop() {
        console.log("🛑 Stopping listener...");
        
        // Stop polling
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }
        
        // Cancel all scheduled extensions
        for (const [passId, timeoutId] of this.scheduledExtensions) {
            clearTimeout(timeoutId);
        }
        this.scheduledExtensions.clear();
        
        // Remove all event listeners
        await this.contract.removeAllListeners();
        
        console.log("✅ Listener stopped successfully");
    }
}

// Main execution
async function main() {
    // Validate environment variables
    const requiredVars = ['RPC_HTTP', 'PRIVATE_KEY', 'CONTRACT_ADDRESS'];
    const missing = requiredVars.filter(varName => !process.env[varName]);
    
    if (missing.length > 0) {
        console.error("❌ Missing required environment variables:", missing.join(', '));
        console.log("📝 Please update listener/.env with the required values");
        process.exit(1);
    }
    
    const listener = new ParkingPassListener();
    
    // Handle graceful shutdown
    process.on('SIGINT', async () => {
        console.log("\n🛑 Received shutdown signal...");
        await listener.stop();
        process.exit(0);
    });
    
    process.on('SIGTERM', async () => {
        console.log("\n🛑 Received termination signal...");
        await listener.stop();
        process.exit(0);
    });
    
    // Start the listener
    await listener.start();
}

// Run the listener
main().catch((error) => {
    console.error("💥 Fatal error:", error);
    process.exit(1);
});