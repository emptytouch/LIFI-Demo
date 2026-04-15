import { useQuery } from '@tanstack/react-query'

export interface Opportunity {
  id: string
  name: string
  protocol: string
  protocolUrl: string
  network: string
  address: string
  apy: number
  apyBase: number
  apyReward: number
  tvlUsd: number
  underlyingTokens: { symbol: string; address: string; decimals: number }[]
}


const INTEGRATOR_ID = "MyFirstDAPP"
async function fetchOpportunities(): Promise<Opportunity[]> {
  const res = await fetch(
    '/earn-api/v1/earn/vaults?chainId=8453&asset=USDC&sortBy=apy&limit=20',
    {
      headers: {
        'x-lifi-integrator': INTEGRATOR_ID,
        'Content-Type': 'application/json',
      },
    }
  )

  const data = await res.json()
  if (!res.ok) throw new Error(data.message ?? '接口请求失败')

  // Composer 支持的协议列表（来自官方文档）
  const SUPPORTED_PROTOCOLS = [
    'morpho', 'aave', 'euler', 'pendle', 'lido',
    'etherfi', 'ethena', 'maple', 'seamless'
  ]

  const vaults: any[] = data.data ?? data.vaults ?? data ?? []

  return vaults
    .filter((v) => v.isTransactional) // 只展示可交互的
    .filter((v) => {
      const protocolName = (v.protocol?.name ?? '').toLowerCase()
      return SUPPORTED_PROTOCOLS.some((p) => protocolName.includes(p))
    })
    .map((v) => ({
      id: v.slug,
      name: v.description || v.name,
      protocol: v.protocol?.name ?? '',
      protocolUrl: v.protocol?.url ?? '',
      network: v.network ?? '',
      address: v.address,
      apy: v.analytics?.apy?.total ?? 0,
      apyBase: v.analytics?.apy?.base ?? 0,
      apyReward: v.analytics?.apy?.reward ?? 0,
      tvlUsd: parseFloat(v.analytics?.tvl?.usd ?? '0'),
      underlyingTokens: v.underlyingTokens ?? [],
    }))
    .sort((a, b) => b.apy - a.apy) // 按总 APY 降序
}

export function useEarnOpportunities() {
  return useQuery({
    queryKey: ['opportunities'],
    queryFn: fetchOpportunities,
    staleTime: 30_000,
  })
}