# Autonomous Parking Pass System

An event-driven autonomous smart contract system where a ParkingPass smart contract is deployed on a local Hardhat blockchain, and an off-chain Node.js listener monitors contract events to automatically extend parking passes when they are near expiry.

## 🏗️ Architecture

- **Smart Contract**: `ParkingPass.sol` - Manages parking passes with automatic extension capability
- **Event Listener**: `listener.js` - Monitors contract events and triggers autonomous actions
- **Deployment Scripts**: Automated deployment and interaction scripts
- **Testing Suite**: Comprehensive tests for all contract functionality

## 📁 Project Structure

```
ParkingPass/
├── contracts/
│   └── ParkingPass.sol          # Main smart contract
├── scripts/
│   ├── deploy.js                # Deployment script
│   └── interact.js              # Contract interaction examples
├── listener/
│   ├── listener.js              # Event listener and automation logic
│   ├── ParkingPassABI.json      # Contract ABI for listener
│   └── env-template             # Environment variables template
├── test/
│   └── ParkingPass.test.js      # Contract tests
├── hardhat.config.js            # Hardhat configuration
└── package.json                 # Project dependencies and scripts
```

## 🔧 Smart Contract Features

### Core Functions

- **`buyPass(durationMinutes)`** - Purchase a parking pass
- **`extendPass(passId, extraMinutes)`** - Extend an existing pass
- **`getPass(passId)`** - Get pass details
- **`isPassValid(passId)`** - Check if pass is currently valid
- **`deactivatePass(passId)`** - Deactivate a pass

### Events

- **`PassCreated`** - Emitted when a new pass is purchased
- **`PassExtended`** - Emitted when a pass is extended

### Pricing

- **0.001 ETH per minute** - Fixed pricing for all passes
- **Credit System** - Excess payments stored as credit for automatic extensions

## 🤖 Autonomous Features

The system demonstrates autonomous behavior through:

1. **Event Monitoring** - Listener watches for `PassCreated` and `PassExtended` events
2. **Automatic Scheduling** - Extensions scheduled based on expiry time
3. **Credit Management** - Uses stored credit for seamless extensions
4. **Error Handling** - Robust error handling and retry logic

### Extension Logic

- Monitors passes and schedules extensions 5 minutes before expiry
- Extends passes by 30 minutes using stored credit
- Handles multiple passes simultaneously
- Prevents duplicate extensions

## 📊 Usage Examples

### Buy a Pass with Credit
```javascript
// Buy 60-minute pass with extra credit for extensions
const tx = await contract.buyPass(60, {
    value: parseEther("0.1") // 0.06 for pass + 0.04 credit
});
```

### Manual Extension
```javascript
// Extend pass by 30 minutes
const tx = await contract.extendPass(passId, 30, {
    value: parseEther("0.03") // If additional payment needed
});
```

## 🧪 Testing

Run the comprehensive test suite:
```bash
npm run test
```

Tests cover:
- Contract deployment
- Pass purchase and validation
- Extension mechanisms
- Credit management
- Edge cases and error conditions

## 📝 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `RPC_HTTP` | Hardhat node URL | `http://127.0.0.1:8545` |
| `PRIVATE_KEY` | Wallet private key | From Hardhat node |
| `CONTRACT_ADDRESS` | Deployed contract address | Set after deployment |
| `EXTENSION_THRESHOLD_MINUTES` | Extension trigger time | `5` |
| `EXTENSION_DURATION_MINUTES` | Extension duration | `30` |

### Network Configuration

The system is configured for local development:
- **Chain ID**: 31337 (Hardhat default)
- **RPC URL**: http://127.0.0.1:8545
- **Gas**: Optimized for local testing

## 🔍 Monitoring and Debugging

### Listener Logs
The listener provides detailed logging:
- Connection status
- Event detection
- Extension scheduling
- Transaction confirmations
- Error reporting

### Contract Interaction
Use Hardhat console for manual testing:
```bash
npx hardhat console --network localhost
```

## 🛠️ Development

### Adding Features
1. Modify `contracts/ParkingPass.sol`
2. Update `listener/ParkingPassABI.json` if interface changes
3. Add corresponding tests in `test/`
4. Update listener logic if needed

### Custom Networks
Add networks to `hardhat.config.js`:
```javascript
networks: {
  testnet: {
    url: "YOUR_RPC_URL",
    accounts: ["YOUR_PRIVATE_KEY"]
  }
}
```

## 🚨 Security Considerations

- **Private Keys**: Never commit private keys to version control
- **Credit Management**: Contract prevents overspending of stored credit
- **Access Control**: Pass owners control their passes
- **Event Validation**: Listener validates events before acting

**Note**: This is a demonstration project for educational purposes. For production use, additional security audits and optimizations would be required.