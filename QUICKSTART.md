# 🚀 Quick Start Guide

Follow these steps to run the Autonomous Parking Pass System:

## Step 1: Set Up Environment
```bash
cp .env.example .env
```

## Step 2: Start the Blockchain Network
```bash
npm run start-network
```
**Keep this terminal open!** You'll see account addresses and private keys.

## Step 3: Deploy the Contract
In a **new terminal**:
```bash
npm run deploy
```
**The contract address is automatically saved to .env!** No manual copying needed.

## Step 4: Start the Listener
```bash
npm run listener
```
**Keep this terminal open!** It will show event monitoring.

## Step 5: Test the System
In a **third terminal**:
```bash
npm run interact
```

## 🎯 What to Expect

1. **Network Terminal**: Shows blockchain activity
2. **Listener Terminal**: Shows event detection and auto-extensions
3. **Interact Terminal**: Shows pass creation and details

The system will automatically extend passes 5 minutes before expiry!

## 🔧 Troubleshooting

### "npx: command not found"
- Make sure Node.js v22 is installed and in PATH
- Run: `source ~/.zshrc && node --version`

### "CONTRACT_ADDRESS not set"
- Run deployment again: `npm run deploy`
- Check that `.env` file exists: `ls -la .env`
- Verify environment: `npm run check-env`

### Connection errors
- Ensure the network terminal is still running
- Check that RPC_HTTP in `.env` is `http://127.0.0.1:8545`
- Verify environment setup: `npm run setup-env`

## 📊 Testing Commands

```bash
# Run all tests
npm run test

# Compile contracts
npm run compile

# Clean build artifacts
npm run clean
```
---

**Need help?** Check the main README.md for detailed documentation.