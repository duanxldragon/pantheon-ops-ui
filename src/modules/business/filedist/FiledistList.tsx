import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FolderUp } from 'lucide-react';
import { AppTable, PageContainer, PageSplitLayout, SideRailPanel } from '../../../components';
import { BusinessPageHeader, MetricCardGrid, StatusBadge } from '../shared';

const FiledistList: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [targets, setTargets] = useState([
    { host: 'web-prod-01', ip: '10.24.6.21', conn: '已连接', pct: 100, hash: '已校验', result: '成功', tone: 'ok' as const },
    { host: 'web-prod-02', ip: '10.24.6.22', conn: '已连接', pct: 72, hash: '传输中', result: '分发中', tone: 'run' as const },
    { host: 'web-prod-03', ip: '10.24.6.23', conn: '指纹变化', pct: 0, hash: '待确认', result: '已阻塞', tone: 'danger' as const },
    { host: 'web-prod-04', ip: '10.24.6.24', conn: '已连接', pct: 100, hash: '已校验', result: '成功', tone: 'ok' as const },
  ]);
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);

  const visibleTargets = targets.filter((t) => (onlyAbnormal ? t.tone !== 'ok' : true));

  const approveFingerprintAndRetry = () => {
    setTargets((prev) =>
      prev.map((t) =>
        t.host === 'web-prod-03'
          ? { ...t, conn: '已连接', pct: 100, hash: '已校验', result: '重试成功', tone: 'ok' }
          : t,
      ),
    );
    onToast('已完成指纹复核并重试', 'web-prod-03 校验通过并完成文件分发');
  };

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="文件分发 / 任务"
        title="配置文件批量分发"
        description="以目标矩阵跟踪连接、传输、校验和失败重试"
        action="新建分发任务"
        onAction={() => onToast('已打开新建分发向导', '可从受控文件库选择配置文件并指定目标分组')}
        onSecondaryAction={(msg) => onToast(msg, '文件分发')}
      />

      <MetricCardGrid
        items={[
          { label: '进行中任务', value: '3', note: '覆盖 38 个目标' },
          { label: '今日成功率', value: '97.8%', note: '成功 184 / 失败 4', tone: 'ok' },
          { label: '待复核指纹', value: String(targets.some((t) => t.tone === 'danger') ? 2 : 0), note: '主机身份发生变化', tone: 'warn' },
          { label: '已管理文件', value: '126', note: '占用 18.4 GB' },
        ]}
      />

      <div className="panel p-4 mb-4">
        <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-[#edf1f6]">
          <div className="flex items-center gap-3">
            <span className="record-badge-icon">
              <FolderUp size={16} />
            </span>
            <div>
              <strong className="block text-[14px]">nginx-prod-config #FD-2841</strong>
              <small className="text-[12px] text-[#667085]">nginx.conf · 12.8 KB · 目标 24 台</small>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone="run">执行中 72%</StatusBadge>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToast('分发任务已暂停', '已完成主机保持不变')}
            >
              暂停
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-4 text-center">
          {[
            { name: '准备文件', sub: 'SHA-256 已校验', done: true },
            { name: '连接目标', sub: '22 / 24 已连接', done: true },
            { name: '并行分发', sub: '16 / 24 已完成', running: true },
            { name: '远端校验', sub: '等待传输完成' },
            { name: '任务完成', sub: '结果汇总' },
          ].map((s, idx) => (
            <div key={s.name} className="p-3 rounded-lg bg-[#f8fafc] border border-[#edf1f6]">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                {s.done ? (
                  <CheckCircle2 size={15} className="text-[#16a34a]" />
                ) : (
                  <span className="text-[12px] font-bold text-[#155eef]">{idx + 1}.</span>
                )}
                <strong className="text-[13px]">{s.name}</strong>
              </div>
              <small className="text-[12px] text-[#667085]">{s.sub}</small>
            </div>
          ))}
        </div>
      </div>

      <PageSplitLayout
        rightRail={
          <SideRailPanel title="任务摘要">
            <dl className="kv-dl">
              <dt>分发策略</dt>
              <dd>每批 8 台 · 间隔 10s</dd>
              <dt>失败策略</dt>
              <dd>失败后停止当前批次</dd>
              <dt>远端路径</dt>
              <dd className="mono">/etc/nginx/nginx.conf</dd>
              <dt>覆盖策略</dt>
              <dd>原文件自动备份</dd>
            </dl>
            <div className="insight-box">
              <strong>安全检查</strong>
              <p>22 个 SSH 指纹匹配，web-prod-03 指纹变化需人工复核。</p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-wide"
              onClick={approveFingerprintAndRetry}
            >
              仅重试失败目标 <ArrowRight size={14} />
            </button>
          </SideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>目标执行矩阵</strong>
              <small>失败目标可独立重试，不影响已成功主机</small>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${onlyAbnormal ? 'btn-primary' : ''}`}
              onClick={() => setOnlyAbnormal((v) => !v)}
            >
              {onlyAbnormal ? '显示全部' : '仅看异常'}
            </button>
          </div>
          <AppTable>
            <thead>
              <tr>
                <th>目标主机</th>
                <th>连接状态</th>
                <th>上传进度</th>
                <th>完整性校验</th>
                <th>结果</th>
                <th aria-label="操作" />
              </tr>
            </thead>
            <tbody>
              {visibleTargets.map((r) => (
                <tr key={r.host}>
                  <td>
                    <strong className="block text-[#151e2e]">{r.host}</strong>
                    <small className="mono text-[12px] text-[#667085]">{r.ip}</small>
                  </td>
                  <td>
                    <StatusBadge tone={r.tone === 'danger' ? 'danger' : 'ok'}>{r.conn}</StatusBadge>
                  </td>
                  <td className="tabular w-36">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-[#e2e7ef] overflow-hidden">
                        <div
                          className="h-full bg-[#155eef] rounded-full"
                          style={{ width: `${r.pct}%` }}
                        />
                      </div>
                      <span className="text-[12px]">{r.pct}%</span>
                    </div>
                  </td>
                  <td>{r.hash}</td>
                  <td>
                    <StatusBadge tone={r.tone}>{r.result}</StatusBadge>
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() =>
                        r.tone === 'danger'
                          ? approveFingerprintAndRetry()
                          : onToast(`${r.host} 校验记录`, `目标路径 /etc/nginx/nginx.conf · ${r.hash}`)
                      }
                    >
                      {r.tone === 'danger' ? '复核并重试' : '详情'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </AppTable>
        </section>
      </PageSplitLayout>
    </PageContainer>
  );
};

export default FiledistList;
