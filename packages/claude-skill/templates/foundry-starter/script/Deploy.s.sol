// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {Counter} from "../src/Counter.sol";

/// @title DeployCounter
/// @notice Deploy the Counter contract to Nexus Testnet
/// @dev Usage:
///   source .env
///   forge script script/Deploy.s.sol:DeployCounter \
///     --rpc-url https://testnet.rpc.nexus.xyz \
///     --broadcast \
///     --private-key $PRIVATE_KEY
contract DeployCounter is Script {
    function run() external returns (Counter counter) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console.log("Deployer:   ", deployer);
        console.log("Chain ID:   ", block.chainid);
        console.log("Balance:    ", deployer.balance);

        vm.startBroadcast(deployerPrivateKey);

        counter = new Counter();

        vm.stopBroadcast();

        console.log("Counter deployed to:", address(counter));
        console.log(
            string.concat(
                "Explorer: https://testnet.explorer.nexus.xyz/address/",
                vm.toString(address(counter))
            )
        );
    }
}
