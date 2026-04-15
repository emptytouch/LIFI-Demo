import { createConfig, http } from 'wagmi'
import { arbitrum, base, mainnet } from 'wagmi/chains'
import { getDefaultConfig } from '@rainbow-me/rainbowkit'
export const config = getDefaultConfig({
  appName: 'One Click Earn',
  projectId: "ac3967b0452b4d099a0012f38c6a4403",
  chains: [arbitrum, base, mainnet],
  transports: {
    [mainnet.id]: http('https://cloudflare-eth.com'),
    [base.id]: http('https://mainnet.base.org'),
    [arbitrum.id]: http('https://arb1.arbitrum.io/rpc'),
  },
})