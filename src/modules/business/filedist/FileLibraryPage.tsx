import React, { useState } from 'react';
import { Edit3, Eye, FileCode, FolderUp, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacySearchToolbar,
  LegacySideRailPanel,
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
  const [editFileTarget, setEditFileTarget] = useState<ControlledFileItem | null>(null);
  const [deleteFileTarget, setDeleteFileTarget] = useState<ControlledFileItem | null>(null);

  const filtered = files.filter((f) => {
    const q = query.trim().toLowerCase();
    const matchQ = !q || f.name.toLowerCase().includes(q) || f.usedBy.toLowerCase().includes(q);
    const matchK = kindFilter === '全部类型' || f.kind === kindFilter;
    return matchQ && matchK;
  });

  const active =
    filtered.find((f) => f.id === selectedId) ?? filtered[0] ?? files[0];

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="部署与分发 / 文件库"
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

      <LegacyPageSplitLayout
        rightRail={
          active ? (
            <LegacySideRailPanel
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
                <dd className="mono text-[12px]">{active.sha256}</dd>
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
            </LegacySideRailPanel>
          ) : undefined
        }
      >
        <section className="col-main">
          <LegacySearchToolbar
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

          <LegacyAppTable>
            <thead>
              <tr>
                <th>文件名称</th>
                <th>类型</th>
                <th>版本 / 大小</th>
                <th>SHA-256 摘要</th>
                <th>引用场景</th>
                <th className="whitespace-nowrap">操作</th>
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
                      <strong className="mono text-[13px]">{f.name}</strong>
                    </div>
                  </td>
                  <td>{f.kind}</td>
                  <td className="mono text-[12px]">
                    {f.version} · {f.size}
                  </td>
                  <td className="mono text-[12px] text-[var(--text-muted)]">
                    <ShieldCheck size={12} className="inline mr-1 text-[#067647]" />
                    {f.sha256}
                  </td>
                  <td className="text-[13px]">{f.usedBy}</td>
                  <td className="whitespace-nowrap">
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
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditFileTarget({ ...f });
                        }}
                      >
                        <Edit3 size={12} />
                        <span>编辑</span>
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
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-[var(--danger)]"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteFileTarget(f);
                        }}
                      >
                        <Trash2 size={12} />
                        <span>删除</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </LegacyAppTable>
        </section>
      </LegacyPageSplitLayout>

      <LegacyAppModal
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
        <pre className="p-3.5 rounded-lg bg-[#0b1220] text-[#d6e0ee] mono text-[12px] leading-relaxed overflow-x-auto m-0">
          {active?.previewContent}
        </pre>
      </LegacyAppModal>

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
      <ResourceFormModal
        visible={editFileTarget !== null}
        title={`编辑受控文件 · ${editFileTarget?.name ?? ''}`}
        subtitle="更新配置基线内容与版本号后将自动重算 SHA-256 摘要"
        submitLabel="保存新版本"
        fields={[
          { name: 'version', label: '版本号', required: true, defaultValue: editFileTarget?.version ?? 'v1' },
          { name: 'usedBy', label: '引用场景说明', required: true, defaultValue: editFileTarget?.usedBy ?? '' },
          {
            name: 'content',
            label: '配置内容',
            type: 'code',
            defaultValue: editFileTarget?.previewContent ?? '',
          },
        ]}
        onCancel={() => setEditFileTarget(null)}
        onSubmit={(vals) => {
          if (!editFileTarget) return;
          setFiles((prev) =>
            prev.map((item) =>
              item.id === editFileTarget.id
                ? {
                    ...item,
                    version: vals.version.trim() || item.version,
                    usedBy: vals.usedBy.trim() || item.usedBy,
                    previewContent: vals.content || item.previewContent,
                  }
                : item,
            ),
          );
          onToast('受控文件已更新', `${editFileTarget.name} (${vals.version})`);
          setEditFileTarget(null);
        }}
      />

      <LegacyAppModal
        visible={deleteFileTarget !== null}
        size="sm"
        title="确认删除受控文件"
        subtitle={deleteFileTarget ? `即将从受控文件库移除「${deleteFileTarget.name}」` : ''}
        onCancel={() => setDeleteFileTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteFileTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteFileTarget) return;
                setFiles((prev) => prev.filter((item) => item.id !== deleteFileTarget.id));
                onToast('受控文件已删除', deleteFileTarget.name);
                setDeleteFileTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除后该文件将从 prod-artifacts 分发候选库移除，已下发到远端主机的文件不受影响。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default FileLibraryPage;
