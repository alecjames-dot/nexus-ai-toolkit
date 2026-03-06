import { expect } from 'chai';
import { ethers } from 'hardhat';
import type { HardhatEthersSigner } from '@nomicfoundation/hardhat-ethers/signers';
import type { Counter } from '../typechain-types';

describe('Counter', () => {
  let counter: Counter;
  let owner: HardhatEthersSigner;
  let nonOwner: HardhatEthersSigner;

  beforeEach(async () => {
    [owner, nonOwner] = await ethers.getSigners();

    const CounterFactory = await ethers.getContractFactory('Counter');
    counter = (await CounterFactory.deploy()) as Counter;
    await counter.waitForDeployment();
  });

  describe('initial state', () => {
    it('starts with count = 0', async () => {
      expect(await counter.count()).to.equal(0n);
    });

    it('sets deployer as owner', async () => {
      expect(await counter.owner()).to.equal(owner.address);
    });
  });

  describe('increment()', () => {
    it('increments the count by 1', async () => {
      await counter.increment();
      expect(await counter.count()).to.equal(1n);
    });

    it('emits Incremented event with correct values', async () => {
      await expect(counter.increment())
        .to.emit(counter, 'Incremented')
        .withArgs(owner.address, 1n);
    });

    it('can be called by anyone', async () => {
      await counter.connect(nonOwner).increment();
      expect(await counter.count()).to.equal(1n);
    });

    it('accumulates across multiple calls', async () => {
      await counter.increment();
      await counter.increment();
      await counter.increment();
      expect(await counter.count()).to.equal(3n);
    });
  });

  describe('reset()', () => {
    beforeEach(async () => {
      await counter.increment();
      await counter.increment();
    });

    it('resets count to 0', async () => {
      await counter.reset();
      expect(await counter.count()).to.equal(0n);
    });

    it('emits Reset event', async () => {
      await expect(counter.reset())
        .to.emit(counter, 'Reset')
        .withArgs(owner.address);
    });

    it('reverts when called by non-owner', async () => {
      await expect(counter.connect(nonOwner).reset())
        .to.be.revertedWithCustomError(counter, 'Unauthorized')
        .withArgs(nonOwner.address);
    });
  });
});
