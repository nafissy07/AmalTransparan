require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun",
      optimizer: {
        enabled: true,
        runs: 200,
      },
      modelChecker: {
        engine: "chc",
        contracts: {
          "contracts/AmalTransparan.sol": ["AmalTransparan"]
        },
        targets: ["assert", "underflow", "overflow", "divByZero", "outOfBounds"],
        showProvedSafe: true,
        showUnproved: true,
        timeout: 20000
      }
    },
  },
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
    }
  }
};