import { useState } from 'react'
import { useWalletClient, usePublicClient } from 'wagmi'
import { encodeFunctionData, parseUnits, maxUint256 } from 'viem'

const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'

// ERC20 ABI
const ERC20_ABI = [
  {
    name: 'allowance',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ type: 'uint256' }],
  },
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ type: 'bool' }],
  },
] as const

// ✅ ERC4626 标准 ABI（关键修复）
const VAULT_ABI = [
  {
    name: 'deposit',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'assets', type: 'uint256' },
      { name: 'receiver', type: 'address' },
    ],
    outputs: [{ name: 'shares', type: 'uint256' }],
  },
] as const

export function useDeposit() {
  const [status, setStatus] = useState<
    'idle' | 'approving' | 'depositing' | 'success' | 'error'
  >('idle')

  const [error, setError] = useState<string | null>(null)

  const { data: walletClient } = useWalletClient()
  const publicClient = usePublicClient()

  const deposit = async (vaultAddress: string, amount: string) => {
    if (!walletClient || !publicClient) {
      setError('请先连接钱包')
      setStatus('error')
      return
    }

    setError(null)

    try {
      const user = walletClient.account.address
      const needAmount = parseUnits(amount, 6)

      // ================================
      // 🟢 Step 1：检查 & approve vault
      // ================================
      const allowance = await publicClient.readContract({
        address: USDC_ADDRESS as `0x${string}`,
        abi: ERC20_ABI,
        functionName: 'allowance',
        args: [user, vaultAddress],
      })

      if (allowance < needAmount) {
        setStatus('approving')

        const approveData = encodeFunctionData({
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [vaultAddress, maxUint256],
        })

        const approveHash = await walletClient.sendTransaction({
          to: USDC_ADDRESS,
          data: approveData,
        })

        await publicClient.waitForTransactionReceipt({ hash: approveHash })
      }

      // ================================
      // 🟢 Step 2：模拟执行（防止 revert）
      // ================================
      await publicClient.simulateContract({
        address: vaultAddress as `0x${string}`,
        abi: VAULT_ABI,
        functionName: 'deposit',
        args: [needAmount, user],
        account: user,
      })

      // ================================
      // 🟢 Step 3：执行 deposit
      // ================================
      setStatus('depositing')

      const depositData = encodeFunctionData({
        abi: VAULT_ABI,
        functionName: 'deposit',
        args: [needAmount, user],
      })

      const hash = await walletClient.sendTransaction({
        to: vaultAddress,
        data: depositData,
      })

      await publicClient.waitForTransactionReceipt({ hash })

      setStatus('success')
    } catch (e: any) {
      console.error('❌ deposit error:', e)

      // ✅ 更清晰错误提示
      if (e.message?.includes('revert')) {
        setError('存款失败：合约拒绝（可能是金额过小或参数错误）')
      } else if (e.message?.includes('insufficient')) {
        setError('余额不足')
      } else {
        setError(e.shortMessage ?? e.message ?? '交易失败')
      }

      setStatus('error')
    }
  }

  const reset = () => {
    setStatus('idle')
    setError(null)
  }
  return { deposit, status, error, reset }
}