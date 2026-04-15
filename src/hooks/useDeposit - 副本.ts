import { useState } from 'react'
import { useWalletClient, usePublicClient } from 'wagmi'
import { base } from 'wagmi/chains'
import { encodeFunctionData, parseUnits } from 'viem'

const INTEGRATOR_ID = import.meta.env.VITE_LIFI_INTEGRATOR_ID
const USDC_ADDRESS_BASE = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'

// ERC20 ABI - 只需要 approve 和 allowance
const ERC20_ABI = [
  {
    name: 'allowance',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
] as const

export function useDeposit() {
  const [status, setStatus] = useState<
    'idle' | 'quoting' | 'approving' | 'depositing' | 'success' | 'error'
  >('idle')
  const [error, setError] = useState<string | null>(null)
  const { data: walletClient } = useWalletClient()
  const publicClient = usePublicClient()

  const deposit = async (vaultAddress: string, amount: string, decimals = 6) => {
    if (!walletClient || !publicClient) {
      setError('请先连接钱包')
      setStatus('error')
      return
    }

    setError(null)

    try {
      // 1. 获取报价
      setStatus('quoting')
      const rawAmount = parseUnits(amount, decimals).toString()

      const params = new URLSearchParams({
        fromChain: String(base.id),
        toChain: String(base.id),
        fromToken: USDC_ADDRESS_BASE,
        toToken: vaultAddress,
        fromAddress: walletClient.account.address,
        toAddress: walletClient.account.address, 
        fromAmount: rawAmount,
        integrator: INTEGRATOR_ID,
      })

      const quoteRes = await fetch(`/api/v1/quote?${params.toString()}`, {
        method: 'GET',
        headers: { 'x-lifi-integrator': INTEGRATOR_ID },
      })

      const quote = await quoteRes.json()
      console.log('Quote 返回：', quote)

      if (!quoteRes.ok) {
        throw new Error(quote.message ?? '报价失败，请重试')
      }

      const tx = quote.transactionRequest
      if (!tx) throw new Error('未获取到交易数据')

      // 2. 检查并处理 USDC 授权
      const spender = tx.to as `0x${string}` // LI.FI 合约地址就是 spender
      const needAmount = parseUnits(amount, decimals)

      // 读取当前授权额度
      const currentAllowance = await publicClient.readContract({
        address: USDC_ADDRESS_BASE as `0x${string}`,
        abi: ERC20_ABI,
        functionName: 'allowance',
        args: [walletClient.account.address, spender],
      })

      console.log('当前授权额度：', currentAllowance.toString())
      console.log('需要授权额度：', needAmount.toString())

      // 如果授权不足，先发 approve 交易
      if (currentAllowance < needAmount) {
        setStatus('approving')
        console.log('授权额度不足，发起 approve...')

        const approveData = encodeFunctionData({
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [spender, needAmount],
        })

        const approveHash = await walletClient.sendTransaction({
          to: USDC_ADDRESS_BASE as `0x${string}`,
          data: approveData,
        })

        console.log('Approve 交易 hash：', approveHash)
        await publicClient.waitForTransactionReceipt({ hash: approveHash })
        console.log('Approve 完成！')
      }

      // 3. 发送存款交易
      setStatus('depositing')
      const depositHash = await walletClient.sendTransaction({
        to: tx.to,
        data: tx.data,
        value: BigInt(tx.value ?? 0),
        gas: tx.gasLimit ? BigInt(tx.gasLimit) : undefined,
      })

      console.log('存款交易 hash：', depositHash)
      await publicClient.waitForTransactionReceipt({ hash: depositHash })

      setStatus('success')
    } catch (e: any) {
      console.error('存款错误：', e)
      setError(e.shortMessage ?? e.message ?? '交易失败')
      setStatus('error')
    }
  }

  const reset = () => {
    setStatus('idle')
    setError(null)
  }

  return { deposit, status, error, reset }
}