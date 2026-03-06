import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

const PACKAGE_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(PACKAGE_DIR, 'public');
const LLMS_TXT_PATH = path.join(PUBLIC_DIR, 'llms.txt');
const LLMS_FULL_TXT_PATH = path.join(PUBLIC_DIR, 'llms-full.txt');

describe('build-llms-txt', () => {
  beforeAll(() => {
    // Run the build script
    execSync('npx ts-node scripts/build-llms-txt.ts', {
      cwd: PACKAGE_DIR,
      stdio: 'pipe',
    });
  }, 30_000);

  describe('llms.txt', () => {
    let content: string;

    beforeAll(() => {
      content = fs.readFileSync(LLMS_TXT_PATH, 'utf-8');
    });

    it('exists in public/', () => {
      expect(fs.existsSync(LLMS_TXT_PATH)).toBe(true);
    });

    it('starts with # Nexus heading', () => {
      expect(content.startsWith('# Nexus')).toBe(true);
    });

    it('contains the llms.txt blockquote description', () => {
      expect(content).toMatch(/^> Nexus is/m);
    });

    it('contains ## Chain Overview section', () => {
      expect(content).toContain('## Chain Overview');
    });

    it('contains the correct chain ID', () => {
      expect(content).toContain('3945');
    });

    it('contains ## RPC Endpoints section', () => {
      expect(content).toContain('## RPC Endpoints');
    });

    it('contains the testnet RPC URL', () => {
      expect(content).toContain('https://testnet.rpc.nexus.xyz');
    });

    it('contains the WebSocket URL', () => {
      expect(content).toContain('wss://testnet.rpc.nexus.xyz');
    });

    it('contains ## Smart Contract Development section', () => {
      expect(content).toContain('## Smart Contract Development');
    });

    it('contains ## SDK & Library Compatibility section', () => {
      expect(content).toContain('## SDK & Library Compatibility');
    });

    it('contains ## Deployment & Verification section', () => {
      expect(content).toContain('## Deployment & Verification');
    });

    it('contains ## Common Errors & Troubleshooting section', () => {
      expect(content).toContain('## Common Errors & Troubleshooting');
    });

    it('mentions the faucet URL', () => {
      expect(content).toContain('https://faucet.nexus.xyz');
    });

    it('mentions the explorer URL', () => {
      expect(content).toContain('https://testnet.explorer.nexus.xyz');
    });
  });

  describe('llms-full.txt', () => {
    let content: string;

    beforeAll(() => {
      content = fs.readFileSync(LLMS_FULL_TXT_PATH, 'utf-8');
    });

    it('exists in public/', () => {
      expect(fs.existsSync(LLMS_FULL_TXT_PATH)).toBe(true);
    });

    it('contains the full reference header', () => {
      expect(content).toContain('Nexus Developer Documentation — Full Reference');
    });

    it('contains all doc filenames as source comments', () => {
      const docsDir = path.join(PACKAGE_DIR, 'docs');
      const docFiles = fs.readdirSync(docsDir).filter((f) => f.endsWith('.md'));
      for (const filename of docFiles) {
        expect(content).toContain(`<!-- Source: ${filename} -->`);
      }
    });

    it('is larger than llms.txt (full content included)', () => {
      const llmsSize = fs.statSync(LLMS_TXT_PATH).size;
      const fullSize = fs.statSync(LLMS_FULL_TXT_PATH).size;
      expect(fullSize).toBeGreaterThan(llmsSize);
    });

    it('contains content from all doc files', () => {
      // Check for content unique to each doc
      expect(content).toContain('Consensus Mechanism');        // doc 01
      expect(content).toContain('curl Examples');               // doc 02
      expect(content).toContain('EVM Equivalence');             // doc 03
      expect(content).toContain('wagmi v2');                    // doc 04
      expect(content).toContain('Deploying with Foundry');      // doc 05
      expect(content).toContain('nonce too low');               // doc 06
    });
  });
});
