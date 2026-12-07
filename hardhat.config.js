
const { subtask } = require("hardhat/config");
const {
  TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD
} = require("hardhat/builtin-tasks/task-names");

require("@nomicfoundation/hardhat-toolbox");

// Paksa Hardhat memakai soljson.js yang menyertakan Z3
// awalnya ini = if (solcVersion === "0.8.20") 
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(
  async ({ solcVersion }, hre, runSuper) => {
    if (solcVersion === "0.8.20") {
      const solc = require("solc");

      return {
        compilerPath: require.resolve("solc/soljson.js"),
        isSolcJs: true,
        version: solcVersion,
        longVersion: solc.version()
      };
    }

    return runSuper();
  }
);

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      evmVersion: "cancun",
      modelChecker: {
        engine: "chc",
        contracts: {
          "contracts/AmalTransparan.sol": ["AmalTransparan"]
        },
        targets: [
          "assert",
          "underflow",
          "overflow",
          "divByZero",
          "outOfBounds"
        ],
        timeout: 20000
      }
    }
  }
};
