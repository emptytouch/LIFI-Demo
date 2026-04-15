import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useState } from 'react'
import { useAccount, useBalance } from 'wagmi'
import { useEarnOpportunities } from './hooks/useEarnOpportunities'
import type { Opportunity } from './hooks/useEarnOpportunities'
import { useDeposit } from './hooks/useDeposit'

function Toast({
  status,
  error,
  onClose,
}: {
  status: string
  error: string | null
  onClose: () => void
}) {
  if (status === 'idle') return null

  const isSuccess = status === 'success'
  const isError = status === 'error'
  const isLoading = !isSuccess && !isError

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6">
      <div className="bg-[#111827] border border-white/10 rounded-2xl p-6 w-full max-w-sm text-center shadow-xl">
        <div className="flex justify-center mb-4">
          {isLoading && (
            <div className="w-12 h-12 rounded-full border-2 border-[#00e5a0]/20 border-t-[#00e5a0] animate-spin" />
          )}
          {isSuccess && (
            <div className="w-12 h-12 rounded-full bg-[#00e5a0]/10 flex items-center justify-center text-2xl">
              ✅
            </div>
          )}
          {isError && (
            <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center text-2xl">
              ❌
            </div>
          )}
        </div>
        <p className="text-white font-bold text-lg mb-2">{STATUS_TEXT[status]}</p>
        {isError && error && <p className="text-red-400 text-sm mb-4">{error}</p>}
        {isSuccess && (
          <p className="text-gray-400 text-sm mb-4">
            你的资产已成功存入，开始自动赚取收益！
          </p>
        )}
        {(isSuccess || isError) && (
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl font-bold text-sm bg-white/8 text-white hover:bg-white/12 transition-all"
          >
            关闭
          </button>
        )}
      </div>
    </div>
  )
}

const STATUS_TEXT: Record<string, string> = {
  idle: '开始赚取收益 →',
  quoting: '获取最优报价中...',
  approving: '等待授权确认...',
  depositing: '存款上链中...',
  success: '✅ 存款成功！',
  error: '❌ 出现错误，请重试',
}

function formatTvl(usd: number): string {
  if (usd >= 1_000_000_000) return `$${(usd / 1_000_000_000).toFixed(1)}B`
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(1)}M`
  if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`
  return `$${usd.toFixed(0)}`
}

function VaultRow({
  opp,
  selected,
  onClick,
}: {
  opp: Opportunity
  selected: boolean
  onClick: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={`grid grid-cols-12 items-center px-4 py-3 rounded-xl border cursor-pointer transition-all ${selected
          ? 'border-[#00e5a0]/50 bg-[#00e5a0]/5'
          : 'border-white/8 bg-white/4 hover:border-white/20 hover:bg-white/6'
        }`}
    >
      <div className="col-span-1 flex items-center">
        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${selected ? 'bg-[#00e5a0]' : 'bg-white/20'
          }`} />
      </div>
      <div className="col-span-5 min-w-0">
        <p className="font-medium text-white truncate text-sm">{opp.name}</p>
        <p className="text-xs text-gray-400 truncate">{opp.protocol}</p>
      </div>
      <div className="col-span-2 text-right">
        <p className="font-bold text-[#00e5a0] text-sm">{opp.apy.toFixed(2)}%</p>
        {opp.apyReward > 0 && (
          <p className="text-xs text-gray-500">+{opp.apyReward.toFixed(1)}% 奖励</p>
        )}
      </div>
      <div className="col-span-2 text-right">
        <p className="text-sm text-white">{formatTvl(opp.tvlUsd)}</p>
      </div>
      <div className="col-span-2 text-right">
        <span className="text-xs bg-white/8 text-gray-300 px-2 py-1 rounded-full">
          {opp.network}
        </span>
      </div>
    </div>
  )
}

const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'

export default function App() {
  const [selected, setSelected] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [filter, setFilter] = useState<'all' | 'high' | 'stable'>('all')

  const { data: opportunities, isLoading, isError } = useEarnOpportunities()
  const { deposit, status, error, reset } = useDeposit()

  const { address } = useAccount()
  const { data: usdcBalance } = useBalance({
    address,
    token: USDC_ADDRESS as `0x${string}`,
  })
  const { data: ethBalance } = useBalance({ address })

  const selectedOpp = opportunities?.find((o) => o.id === selected)

  const filtered = opportunities?.filter((opp) => {
    if (filter === 'high') return opp.apy >= 5
    if (filter === 'stable') return opp.apy < 5
    return true
  })

  const estimatedYearly =
    selectedOpp && parseFloat(amount) > 0
      ? ((parseFloat(amount) * selectedOpp.apy) / 100).toFixed(2)
      : null

  const isSubmitting =
    status === 'quoting' || status === 'approving' || status === 'depositing'

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-white flex flex-col">
      <Toast status={status} error={error} onClose={reset} />

      {/* Header */}
      <header className="border-b border-white/8 px-8 py-4 flex justify-between items-center flex-shrink-0">
        <h1 className="text-2xl font-bold tracking-tight">
          one<span className="text-[#00e5a0]">earn</span>
        </h1>
        <div className="flex items-center gap-8">
          {opportunities && (
            <div className="flex gap-6 text-sm text-gray-400">
              <span>
                最高年化{' '}
                <span className="text-[#00e5a0] font-bold">
                  {Math.max(...opportunities.map((o) => o.apy)).toFixed(1)}%
                </span>
              </span>
              <span>
                协议数{' '}
                <span className="text-white font-bold">
                  {new Set(opportunities.map((o) => o.protocol)).size}+
                </span>
              </span>
              <span>
                网络数{' '}
                <span className="text-white font-bold">
                  {new Set(opportunities.map((o) => o.network)).size}+
                </span>
              </span>
              {address && ethBalance && (
                <span>
                  Gas{' '}
                  <span className="text-white font-bold">
                    {parseFloat(ethBalance.formatted).toFixed(4)} ETH
                  </span>
                </span>
              )}
            </div>
          )}
          <ConnectButton showBalance={false} chainStatus="icon" accountStatus="avatar" />
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-8 py-8">

        {/* Hero */}
        <div className="mb-8">
          <h2 className="text-4xl font-bold leading-tight mb-2">
            让你的资产
            <span className="text-[#00e5a0]"> 自动增值</span>
          </h2>
          <p className="text-gray-400 text-sm">
            接入 20+ 协议，60+ 条链，一键存入最优收益
          </p>
        </div>

        {/* 双栏布局 */}
        <div className="grid grid-cols-3 gap-8 items-start">

          {/* 左栏：Vault 列表 */}
          <div className="col-span-2">
            <div className="flex items-center gap-2 mb-4">
              {(['all', 'stable', 'high'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`text-sm px-4 py-1.5 rounded-full border transition-all ${filter === f
                      ? 'border-[#00e5a0] text-[#00e5a0] bg-[#00e5a0]/10'
                      : 'border-white/10 text-gray-400 hover:border-white/20'
                    }`}
                >
                  {f === 'all' ? '全部' : f === 'stable' ? '稳健 (<5%)' : '高收益 (≥5%)'}
                </button>
              ))}
              <span className="ml-auto text-sm text-gray-500">
                {filtered?.length ?? 0} 个方案
              </span>
            </div>

            <div className="grid grid-cols-12 text-xs text-gray-500 uppercase tracking-widest px-4 mb-2">
              <span className="col-span-1" />
              <span className="col-span-5">方案 / 协议</span>
              <span className="col-span-2 text-right">年化收益</span>
              <span className="col-span-2 text-right">锁仓量</span>
              <span className="col-span-2 text-right">网络</span>
            </div>

            {isLoading && (
              <div className="space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-14 bg-white/4 border border-white/8 rounded-xl animate-pulse" />
                ))}
              </div>
            )}

            {isError && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-sm text-red-400">
                加载失败，请刷新重试
              </div>
            )}

            {!isLoading && !isError && (
              <div className="space-y-2 overflow-y-auto max-h-[560px] pr-1">
                {filtered?.length === 0 ? (
                  <p className="text-gray-500 text-sm text-center py-16">
                    暂无符合条件的收益方案
                  </p>
                ) : (
                  filtered?.map((opp) => (
                    <VaultRow
                      key={opp.id}
                      opp={opp}
                      selected={selected === opp.id}
                      onClick={() => setSelected(opp.id)}
                    />
                  ))
                )}
              </div>
            )}
          </div>

          {/* 右栏：存款面板 */}
          <div className="col-span-1 sticky top-8">
            <div className="bg-white/4 border border-white/8 rounded-2xl p-6">
              <h3 className="font-bold text-lg mb-5">存入资产</h3>

              {/* 已选方案 */}
              {selectedOpp ? (
                <div className="bg-[#00e5a0]/5 border border-[#00e5a0]/20 rounded-xl p-4 mb-5">
                  <p className="text-sm font-medium text-white truncate mb-1">
                    {selectedOpp.name}
                  </p>
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-gray-400">
                      {selectedOpp.protocol} · {selectedOpp.network}
                    </p>
                    <p className="text-base font-bold text-[#00e5a0]">
                      {selectedOpp.apy.toFixed(2)}%
                    </p>
                  </div>
                  {selectedOpp.underlyingTokens.length > 0 && (
                    <div className="flex gap-1 mt-2 flex-wrap">
                      {selectedOpp.underlyingTokens.map((t) => (
                        <span
                          key={t.address}
                          className="text-xs bg-white/8 text-gray-300 px-2 py-0.5 rounded-full"
                        >
                          {t.symbol}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white/4 border border-dashed border-white/15 rounded-xl p-4 mb-5 text-center">
                  <p className="text-sm text-gray-500">← 请先从左侧选择收益方案</p>
                </div>
              )}

              {/* 金额输入 */}
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs text-gray-500 uppercase tracking-widest">
                  存入金额
                </label>
                {address && (
                  <span className="text-xs text-gray-400">
                    余额：
                    <span className="text-white font-medium">
                      {usdcBalance
                        ? `${parseFloat(usdcBalance.formatted).toFixed(2)} USDC`
                        : '--'}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex gap-2 mb-4">
                <div className="relative flex-1">
                  <input
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white/6 border border-white/10 rounded-xl px-4 py-3 pr-16 text-xl font-bold text-white outline-none focus:border-[#00e5a0]/40 transition-colors"
                  />
                  {usdcBalance && (
                    <button
                      onClick={() => setAmount(parseFloat(usdcBalance.formatted).toFixed(6))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#00e5a0] bg-[#00e5a0]/10 border border-[#00e5a0]/20 px-2 py-1 rounded-lg hover:bg-[#00e5a0]/20 transition-all"
                    >
                      MAX
                    </button>
                  )}
                </div>
                <span className="bg-[#00e5a0]/15 text-[#00e5a0] px-4 py-3 rounded-xl font-medium flex items-center text-sm flex-shrink-0">
                  USDC
                </span>
              </div>

              {/* 预期收益 */}
              {estimatedYearly && (
                <div className="bg-white/4 rounded-xl p-3 mb-5 flex justify-between text-sm">
                  <span className="text-gray-400">预计年收益</span>
                  <span className="text-[#00e5a0] font-bold">+${estimatedYearly} USDC</span>
                </div>
              )}

              {/* 存款按钮 */}
              <button
                onClick={() => {
                  if (selectedOpp) deposit(selectedOpp.address, amount)
                }}
                disabled={!selected || !amount || parseFloat(amount) <= 0 || isSubmitting}
                className={`w-full py-4 rounded-xl font-bold text-base transition-all ${!selected || !amount || parseFloat(amount) <= 0 || isSubmitting
                    ? 'bg-white/10 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-[#00e5a0] to-[#00b8ff] text-[#0a0f1e] hover:opacity-90 active:scale-[0.98]'
                  }`}
              >
                {STATUS_TEXT[status]}
              </button>

              {/* 免责声明 */}
              <p className="text-xs text-gray-600 text-center mt-4">
                DeFi 存款存在风险，APY 数据仅供参考，请自行评估
              </p>
            </div>
          </div>

        </div>
      </main>
    </div>
  )
}