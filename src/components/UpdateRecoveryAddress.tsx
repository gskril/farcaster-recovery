import {
  Button,
  Helper,
  Input,
  OutlinkSVG,
  Spinner,
  Typography,
} from '@ensdomains/thorin'
import { useState } from 'react'
import { Address, isAddress } from 'viem'
import { normalize } from 'viem/ens'
import {
  useAccount,
  useEnsAddress,
  useReadContract,
  useSimulateContract,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from 'wagmi'
import { optimism } from 'wagmi/chains'

import { ID_REGISTRY } from '../contracts'
import useDebounce from '../hooks/useDebounce'
import { useFetch } from '../hooks/useFetch'
import { useIsMounted } from '../hooks/useIsMounted'
import { truncateAddress } from '../utils'
import { Card, CardDescription } from './atoms'

type ApiResponse = {
  result: {
    user: {
      fid: number
      username: string
      displayName: string
      pfp: {
        url: string
        verified: boolean
      }
    }
  }
}

type Props = { address: Address; fid: bigint }

function safeNormalize(name?: string) {
  if (!name) return undefined
  try {
    return normalize(name)
  } catch {
    return undefined
  }
}

export function UpdateRecoveryAddress({ address, fid }: Props) {
  const [_recoveryInput, setRecoveryInput] = useState<string>()
  const recoveryInput = useDebounce(_recoveryInput, 500)
  const { chainId } = useAccount()
  const { switchChain } = useSwitchChain()
  const isMounted = useIsMounted()

  // Resolve potential ENS names
  const ensName = safeNormalize(recoveryInput)
  const { data: ensAddress, isLoading: ensAddressIsLoading } = useEnsAddress({
    name: ensName,
    chainId: 1,
    query: { enabled: !!ensName?.includes('.') },
  })

  // Set the recovery address (address if provided directly or resolved address from ENS name)
  const recoveryAddress = !!recoveryInput
    ? isAddress(recoveryInput)
      ? recoveryInput
      : !!ensAddress
      ? ensAddress
      : undefined
    : undefined

  // Get the current recovery address
  const { data: currentRecoveryAddress } = useReadContract({
    ...ID_REGISTRY,
    chainId: optimism.id,
    functionName: 'recoveryOf',
    args: [fid],
  })

  const prepareTx = useSimulateContract({
    ...ID_REGISTRY,
    chainId: optimism.id,
    functionName: 'changeRecoveryAddress',
    args: recoveryAddress ? [recoveryAddress] : undefined,
    query: { enabled: !!recoveryAddress },
  })

  const tx = useWriteContract()
  const receipt = useWaitForTransactionReceipt({
    chainId: optimism.id,
    hash: tx.data,
  })

  const farcasterAccount = useFetch<{ username?: string }>(
    `/api/user-by-fid?fid=${fid}`
  )
  const farcasterUsername = farcasterAccount.data?.username || undefined

  if (!isMounted) return null

  if (!farcasterAccount.data && !farcasterAccount.error) {
    return (
      <Card>
        <Spinner />
      </Card>
    )
  }

  return (
    <Card title="Set Your Recovery Address">
      <CardDescription>
        If you ever lose your Farcaster seed phrase, you&apos;ll be able to
        recover{' '}
        {farcasterUsername
          ? `@${farcasterUsername}`
          : `your account (FID #${fid.toString()})`}{' '}
        from this address.
      </CardDescription>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.375rem',
          width: '100%',
        }}
      >
        <Input
          type="text"
          hideLabel
          label="Address or ENS name"
          placeholder="Address or ENS name"
          disabled={tx.isPending || !!tx.data}
          suffix={ensAddressIsLoading ? <Spinner /> : null}
          onChange={(e) => setRecoveryInput(e.target.value)}
        />

        {ensAddress && (
          <Typography
            fontVariant="labelHeading"
            color="textTertiary"
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {recoveryAddress}
          </Typography>
        )}
      </div>

      {tx.data ? (
        <Button
          as="a"
          suffix={<OutlinkSVG />}
          loading={receipt.isLoading}
          colorStyle={receipt.isError ? 'redPrimary' : 'purplePrimary'}
          href={`https://optimistic.etherscan.io/tx/${tx.data}`}
          target="_blank"
        >
          {receipt.isSuccess
            ? 'Success!'
            : receipt.isError
            ? 'Transaction Failed'
            : 'Pending'}
        </Button>
      ) : chainId !== optimism.id ? (
        <Button
          colorStyle="purplePrimary"
          onClick={() => switchChain({ chainId: optimism.id })}
        >
          Switch to OP Mainnet
        </Button>
      ) : (
        <Button
          colorStyle="purplePrimary"
          onClick={() =>
            prepareTx.data && tx.writeContract(prepareTx.data.request)
          }
          disabled={!recoveryAddress || !prepareTx.data || tx.isPending}
        >
          {tx.isPending
            ? 'Confirm in Wallet'
            : prepareTx.isError
            ? 'Error Preparing Transaction'
            : 'Set Recovery Address'}
        </Button>
      )}

      {currentRecoveryAddress && !tx.data && (
        <Helper>
          Your current recovery address is{' '}
          {truncateAddress(currentRecoveryAddress)}
        </Helper>
      )}
    </Card>
  )
}
