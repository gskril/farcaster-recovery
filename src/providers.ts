import { getDefaultConfig } from '@rainbow-me/rainbowkit'
import { http } from 'wagmi'
import { mainnet, optimism } from 'wagmi/chains'

const WALLETCONNECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_ID

if (!WALLETCONNECT_ID) {
  throw new Error('Missing NEXT_PUBLIC_WALLETCONNECT_ID')
}

export const wagmiConfig = getDefaultConfig({
  appName: 'FID Manager',
  projectId: WALLETCONNECT_ID,
  chains: [optimism, mainnet],
  transports: {
    [optimism.id]: http(),
    [mainnet.id]: http(),
  },
  ssr: true,
})
