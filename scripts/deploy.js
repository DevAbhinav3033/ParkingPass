const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("Starting deployment...");
  
  // Get the contract factory
  const ParkingPass = await hre.ethers.getContractFactory("ParkingPass");
  
  // Deploy the contract
  console.log("Deploying ParkingPass...");
  const parkingPass = await ParkingPass.deploy();
  
  // Wait for deployment to be mined
  await parkingPass.waitForDeployment();
  
  const contractAddress = await parkingPass.getAddress();
  console.log("ParkingPass deployed to:", contractAddress);
  
  // Display some useful information
  console.log("\n=== Deployment Information ===");
  console.log("Contract Address:", contractAddress);
  console.log("Network:", hre.network.name);
  console.log("Chain ID:", (await hre.ethers.provider.getNetwork()).chainId);
  
  // Get deployer information
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployed by:", deployer.address);
  console.log("Deployer balance:", hre.ethers.formatEther(await hre.ethers.provider.getBalance(deployer.address)), "ETH");
  
  console.log("\n=== Next Steps ===");
  console.log("1. Contract address:", contractAddress);
  console.log("2. Updating .env file automatically...");
  
  // Auto-update .env file with contract address
  const fs = require('fs');
  const path = require('path');
  
  try {
    const envPath = path.join(__dirname, '..', '.env');
    let envContent = '';
    
    // Read existing .env file or create from template
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf8');
    } else {
      const templatePath = path.join(__dirname, '..', 'env-template');
      if (fs.existsSync(templatePath)) {
        envContent = fs.readFileSync(templatePath, 'utf8');
        console.log("   Created .env from template");
      }
    }
    
    // Update CONTRACT_ADDRESS
    const updatedContent = envContent.replace(
      /^CONTRACT_ADDRESS=.*$/m,
      `CONTRACT_ADDRESS=${contractAddress}`
    );
    
    fs.writeFileSync(envPath, updatedContent);
    console.log("   ✅ Updated .env with contract address");
    
  } catch (error) {
    console.log("   ⚠️  Could not update .env automatically:", error.message);
    console.log("   Please manually set CONTRACT_ADDRESS=" + contractAddress);
  }
  
  console.log("3. Run the listener: npm run listener");
  
  return contractAddress;
}

// Handle errors
main()
  .then((address) => {
    console.log("Deployment completed successfully!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Deployment failed:");
    console.error(error);
    process.exit(1);
  });