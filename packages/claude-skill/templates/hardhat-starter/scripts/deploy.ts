import { ethers, network } from 'hardhat';

async function main(): Promise<void> {
  const [deployer] = await ethers.getSigners();

  console.log('Network:  ', network.name);
  console.log('Chain ID: ', (await ethers.provider.getNetwork()).chainId.toString());
  console.log('Deployer: ', deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log('Balance:  ', ethers.formatEther(balance), 'NEX\n');

  console.log('Deploying Counter...');
  const Counter = await ethers.getContractFactory('Counter');
  const counter = await Counter.deploy();
  await counter.waitForDeployment();

  const address = await counter.getAddress();
  console.log('Counter deployed to:', address);

  if (network.name === 'nexusTestnet') {
    console.log('\nExplorer:', `https://testnet.explorer.nexus.xyz/address/${address}`);
    console.log('\nTo verify:');
    console.log(`  npx hardhat verify --network nexusTestnet ${address}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
