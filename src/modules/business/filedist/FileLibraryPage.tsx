import React, { useState } from 'react';
import { Eye, FileCode, FolderUp, Plus, ShieldCheck } from 'lucide-react';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
} from '../../../components';
import type { Tone, View } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../shared';

interface ControlledFileItem {
  id: string;
  name: string;
  kind: '配置文件' | '采集器二进制' | '初始化脚本' | 'TLS 证书';
  version: string;
  size: string;
  sha256: string;
  bucket: string;
  usedBy: string;
  status: string;
  tone: Tone;
  previewContent: string;
}

const INITIAL_FILES: ControlledFileItem[] = [
  {
    id: 'file-1',
    name: 'otel-collector-config.yaml',
    kind: '配置文件',
    version: 'v6',
    size: '4.6 KB',
    sha256: '9f86d081884c7d65...4a2b',
    bucket: 'prod-artifacts',
    usedBy: 'Pantheon 观测采集套件部署模板',
    status: '校验通过',
    tone: 'ok',
    previewContent: `receivers:\n  otlp:\n    protocols:\n      grpc:\n        endpoint: 0.0.0.0:4317\n  hostmetrics:\n    collection_interval: 15s\nexporters:\n  prometheusremotewrite:\n    endpoint: http://prom.prod.pantheon.internal:9090/api/v1/write`,
  },
  {
    id: 'file-2',
    name: 'nginx.conf',
    kind: '配置文件',
    version: 'v18',
    size: '12.8 KB',
    sha256: 'e3b0c44298fc1c14...9b72',
    bucket: 'prod-artifacts',
    usedBy: '订单网关反向代理配置分发 (#FD-2841)',
    status: '校验通过',
    tone: 'ok',
    previewContent: `worker_processes auto;\nworker_rlimit_nofile 65535;\nhttp {\n  upstream order_api_pool {\n    server 10.24.6.21:8080 max_fails=2 fail_timeout=5s;\n    keepalive 64;\n  }\n}`,
  },
  {
    id: 'file-3',
    name: 'node_exporter-1.8.2.linux-amd64.tar.gz',
    kind: '采集器二进制',
    version: '1.8.2',
    size: '11.2 MB',
    sha256: '6809dd0b3ec45fd6...e91c',
    bucket: 'prod-artifacts',
    usedBy: 'CMDB 裸机监控采集离线安装包',
    status: '校验通过',
    tone: 'ok',
    previewContent: `[Binary Archive] tar -tzf node_exporter-1.8.2.linux-amd64.tar.gz\n-rwxr-xr-x node_exporter (ELF 64-bit LSB executable, x86-64)`,
  },
  {
    id: 'file-4',
    name: 'pantheon-host-sysctl-init.sh',
    kind: '初始化脚本',
    version: 'v4',
    size: '3.2 KB',
    sha256: '4b227777d4dd1fc6...1d8f',
    bucket: 'prod-artifacts',
    usedBy: '新导入主机内核与句柄基线加固',
    status: '校验通过',
    tone: 'ok',
    previewContent: `#!/usr/bin/env bash\nsysctl -w net.core.somaxconn=4096\nsysctl -w vm.max_map_count=262144`,
  },
];

const FileLibraryPage: React.FC<{
  onView: (v: View) => void;
  onToast: (title: string, desc: string) => void;
}> = ({ onView, onToast }) => {
  const [files, setFiles] = useState<ControlledFileItem[]>(INITIAL_FILES);
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('全部类型');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_FILES[0].id);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const filtered = files.filter((f) => {
    const q = query.trim().toLowerCase();
    const matchQ = !q || f.name.toLowerCase().includes(q) || f.usedBy.toLowerCase().includes(q);
    const matchK = kindFilter === '全部类型' || f.kind === kindFilter;
    return matchQ && matchK;
  });

  const active =
    filtered.find((f) => f.id === selectedId) ?? filtered[0] ?? files[0];

  return (
    <PageContainer>
      <BusinessPageHeader
        eyebrow="文件分发 / 受控文件库"
        title="受控配置文件与离线制品库"
        description="统一托管需下发至 CMDB 主机的配置文件、采集器离线包与基线脚本，强制记录版本快照与 SHA-256 完整性指纹"
        action="上传受控文件"
        onAction={() => setUploadOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '受控文件库')}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          { label: '受控文件总数', value: `${files.length} 个`, note: '全部生成 SHA-256 指纹', tone: 'ok' },
          { label: '可观测采集配置', value: '2 项', note: 'OTel Collector + Node Exporter' },
          { label: '关联存储桶', value: 'prod-artifacts', note: 'MinIO S3 多副本高可用', tone: 'ok' },
          { label: '自动备份回滚', value: '已开启', note: '覆盖远端文件前自动保留 .bak' },
        ]}
      />

      <PageSplitLayout
        rightRail={
          active ? (
            <SideRailPanel
              title="文件版本与指纹校验"
              extra={<StatusBadge tone={active.tone}>{active.version}</StatusBadge>}
            >
              <strong className="mono text-[14px] block mb-2">{active.name}</strong>
              <dl className="kv-dl">
                <dt>文件类型</dt>
                <dd>{active.kind}</dd>
                <dt>文件大小</dt>
                <dd className="mono">{active.size}</dd>
                <dt>SHA-256</dt>
                <dd className="mono text-[11.5px]">{active.sha256}</dd>
                <dt>存储端点</dt>
                <dd className="mono">{active.bucket}</dd>
                <dt>引用场景</dt>
                <dd>{active.usedBy}</dd>
              </dl>

              <div className="flex flex-col gap-2 mt-3">
                <button
                  type="button"
                  className="btn btn-primary btn-wide"
                  onClick={() => onView('filedist')}
                >
                  <FolderUp size={14} />
                  <span>将此文件批量分发到 CMDB 主机</span>
                </button>
                <button
                  type="button"
                  className="btn btn-wide"
                  onClick={() => setPreviewOpen(true)}
                >
                  <Eye size={14} />
                  <span>预览文件基线内容</span>
                </button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <SearchToolbar
            query={query}
            onQueryChange={setQuery}
            placeholder="搜索文件名或引用场景"
            filterOptions={['全部类型', '配置文件', '采集器二进制', '初始化脚本']}
            filterValue={kindFilter}
            onFilterChange={setKindFilter}
            onReset={() => {
              setQuery('');
              setKindFilter('全部类型');
            }}
          />

          <AppTable>
            <thead>
              <tr>
                <th>文件名称</th>
                <th>类型</th>
                <th>版本 / 大小</th>
                <th>SHA-256 摘要</th>
                <th>引用场景</th>
                <th className="text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <tr
                  key={f.id}
                  className={active?.id === f.id ? 'selected' : ''}
                  onClick={() => setSelectedId(f.id)}
                >
                  <td>
                    <div className="cell-primary">
                      <span className="record-badge-icon">
                        <FileCode size={14} />
                      </span>
                      <strong className="mono text-[12.5px]">{f.name}</strong>
                    </div>
                  </td>
                  <td>{f.kind}</td>
                  <td className="mono text-[12px]">
                    {f.version} · {f.size}
                  </td>
                  <td className="mono text-[11.5px] text-[var(--text-muted)]">
                    <ShieldCheck size={12} className="inline mr-1 text-[#067647]" />
                    {f.sha256}
                  </td>
                  <td className="text-[12.5px]">{f.usedBy}</td>
                  <td className="text-right">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(f.id);
                          setPreviewOpen(true);
                        }}
                      >
                        预览
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onView('filedist');
                        }}
                      >
                        去分发
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </AppTable>
        </section>
      </PageSplitLayout>

      <AppModal
        visible={previewOpen}
        size="md"
        title={`受控文件基线预览 · ${active?.name ?? ''}`}
        subtitle={`版本 ${active?.version ?? ''} · SHA-256: ${active?.sha256 ?? ''}`}
        onCancel={() => setPreviewOpen(false)}
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setPreviewOpen(false);
              onView('filedist');
            }}
          >
            前往创建分发任务
          </button>
        }
      >
        <pre className="p-3.5 rounded-xl bg-[#0b1220] text-[#d6e0ee] mono text-[12px] leading-relaxed overflow-x-auto m-0">
          {active?.previewContent}
        </pre>
      </AppModal>

      <ResourceFormModal
        visible={uploadOpen}
        title="登记新受控配置文件 / 制品"
        subtitle="入库时自动计算 SHA-256 指纹并写入 prod-artifacts 存储桶"
        submitLabel="入库受控文件"
        fields={[
          { name: 'name', label: '文件名称', required: true, placeholder: '例如：promtail-prod.yaml' },
          {
            name: 'kind',
            label: '文件类型',
            type: 'select',
            options: ['配置文件', '采集器二进制', '初始化脚本'],
            required: true,
          },
          { name: 'version', label: '版本号', required: true, defaultValue: 'v1' },
          { name: 'usedBy', label: '用途说明', required: true, defaultValue: '宿主机日志采集管道配置' },
          {
            name: 'content',
            label: '配置内容（选填）',
            type: 'code',
            defaultValue: 'server:\n  http_listen_port: 9080',
          },
        ]}
        onCancel={() => setUploadOpen(false)}
        onSubmit={(vals) => {
          const item: ControlledFileItem = {
            id: `file-${Date.now().toString().slice(-4)}`,
            name: vals.name.trim(),
            kind: vals.kind as ControlledFileItem['kind'],
            version: vals.version.trim(),
            size: '2.4 KB',
            sha256: 'a7c9e2108f3d4b12...8c4e',
            bucket: 'prod-artifacts',
            usedBy: vals.usedBy.trim(),
            status: '校验通过',
            tone: 'ok',
            previewContent: vals.content || '# Managed by Pantheon File Library',
          };
          setFiles((prev) => [item, ...prev]);
          setSelectedId(item.id);
          setUploadOpen(false);
          onToast(`已入库受控文件 ${item.name}`, `版本 ${item.version} · SHA-256 指纹已生成`);
        }}
      />
    </PageContainer>
  );
};

export default FileLibraryPage;
