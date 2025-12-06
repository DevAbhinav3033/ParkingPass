const hre = require("hardhat");
const { parseEther, formatEther } = require("ethers");
require("dotenv").config();

async function main() {
    // Get contract instance
    const contractAddress = process.env.CONTRACT_ADDRESS;
    if (!contractAddress) {
        console.error("❌ CONTRACT_ADDRESS not set in environment");
        console.log("💡 Run deployment first: npx hardhat run scripts/deploy.js --network localhost");
        process.exit(1);
    }
    
    const ParkingPass = await hre.ethers.getContractFactory("ParkingPass");
    const contract = ParkingPass.attach(contractAddress);
    
    // Get signers
    const [deployer, user1, user2] = await hre.ethers.getSigners();
    
    console.log("🚗 Parking Pass Interaction Script");
    console.log("📝 Contract:", contractAddress);
    console.log("👤 User1:", user1.address);
    
    try {
        // Check current pass counter
        const passCounter = await contract.passCounter();
        console.log("📊 Current pass counter:", passCounter.toString());
        
        // Buy a 10-minute parking pass with extra payment for credit
        console.log("\n🎫 Buying a 10-minute parking pass...");
        const durationMinutes = 10;
        const requiredPayment = parseEther((durationMinutes * 0.001).toString()); // 0.001 ETH per minute
        const extraCredit = parseEther("0.05"); // Extra 0.05 ETH as credit
        const totalPayment = requiredPayment + extraCredit;
        
        console.log("💰 Required payment:", formatEther(requiredPayment), "ETH");
        console.log("💳 Extra credit:", formatEther(extraCredit), "ETH");
        console.log("💸 Total payment:", formatEther(totalPayment), "ETH");
        
        const tx = await contract.connect(user1).buyPass(durationMinutes, {
            value: totalPayment
        });
        
        console.log("📡 Transaction sent:", tx.hash);
        const receipt = await tx.wait();
        console.log("✅ Transaction confirmed!");
        
        // Get the pass ID from the event
        const passCreatedEvent = receipt.logs.find(log => {
            try {
                const parsed = contract.interface.parseLog(log);
                return parsed.name === "PassCreated";
            } catch {
                return false;
            }
        });
        
        if (passCreatedEvent) {
            const parsedEvent = contract.interface.parseLog(passCreatedEvent);
            const passId = parsedEvent.args.passId;
            
            console.log("🆔 Pass ID:", passId.toString());
            
            // Get pass details
            const passInfo = await contract.getPass(passId);
            console.log("\n📋 Pass Details:");
            console.log("  Owner:", passInfo.owner);
            console.log("  Expiry:", new Date(Number(passInfo.expiry) * 1000).toLocaleString());
            console.log("  Duration:", Number(passInfo.duration) / 60, "minutes");
            console.log("  Credit:", formatEther(passInfo.creditWei), "ETH");
            console.log("  Active:", passInfo.active);
            
            // Check if pass is valid
            const isValid = await contract.isPassValid(passId);
            console.log("  Valid:", isValid);
            
            // Check time until expiry
            const timeUntilExpiry = await contract.getTimeUntilExpiry(passId);
            console.log("  Time until expiry:", Number(timeUntilExpiry) / 60, "minutes");
            
            console.log("\n💡 The listener should automatically extend this pass when it's about to expire!");
            console.log("⏰ Make sure the listener is running: node listener/listener.js");
        }
        
    } catch (error) {
        console.error("❌ Error:", error.message);
    }
}

main()
    .then(() => {
        console.log("\n✅ Interaction completed successfully!");
    })
    .catch((error) => {
        console.error("💥 Fatal error:", error);
        process.exit(1);
    });