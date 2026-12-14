import React, { useState } from 'react';
import {
  Button,
  Card,
  Dropdown,
  Menu,
  Select,
  Space,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import type { ColumnProps } from '@arco-design/web-react/es/Table/interface';
import {
  IconCode,
  IconDelete,
  IconDown,
  IconEdit,
  IconEye,
  IconSafe,
  IconSend,
} from '@arco-design/web-react/icon';
import {
  AppModal,
  AppTable,
  PageContainer,
  PageSplitLayout,
  SearchToolbar,
  SideRailPanel,
  TABLE_ACTION_COLUMN_WIDTH,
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

  const active = filtered.find((f) => f.id === selectedId) ?? filtered[0] ?? files[0];

  const columns: ColumnProps<ControlledFileItem>[] = [
    {
      title: '文件名称',
      dataIndex: 'name',
      width: 260,
      ellipsis: true,
      render: (_: unknown, f: ControlledFileItem) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="record-badge-icon shrink-0">
            <IconCode />
          </span>
          <Tooltip content={f.name}>
            <span className="block font-medium mono truncate text-[var(--text-primary)]">
              {f.name}
            </span>
          </Tooltip>
        </div>
      ),
    },
    {
      title: '类型',
      dataIndex: 'kind',
      width: 130,
      render: (val: string) => <Tag color="arcoblue">{val}</Tag>,
    },
    {
      title: '版本 / 大小',
      dataIndex: 'version',
      width: 140,
      render: (_: unknown, f: ControlledFileItem) => (
        <span className="whitespace-nowrap">
          <span className="mono">{f.version}</span>
          <span className="text-[var(--text-tertiary)] mx-1">·</span>
          <span className="tabular">{f.size}</span>
        </span>
      ),
    },
    {
      title: 'SHA-256 摘要',
      dataIndex: 'sha256',
      width: 220,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block mono text-caption text-[var(--text-secondary)] truncate">
            <IconSafe className="mr-1 text-[var(--color-success)]" />
            {val}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '引用场景',
      dataIndex: 'usedBy',
      width: 240,
      ellipsis: true,
      render: (val: string) => (
        <Tooltip content={val}>
          <span className="block truncate">{val}</span>
        </Tooltip>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: TABLE_ACTION_COLUMN_WIDTH.medium,
      fixed: 'right',
      render: (_: unknown, f: ControlledFileItem) => (
        <Space size={4}>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId(f.id);
              setPreviewOpen(true);
            }}
          >
            预览
          </Button>
          <Button
            type="text"
            size="mini"
            onClick={(e) => {
              e.stopPropagation();
              onView('filedist');
            }}
          >
            去分发
          </Button>
          <Dropdown
            trigger="click"
            position="br"
            droplist={
              <Menu
                onClickMenuItem={(key, e) => {
                  e.stopPropagation();
                  if (key === 'edit') {
                    setEditFileTarget({ ...f });
                  } else if (key === 'delete') {
                    setDeleteFileTarget(f);
                  }
                }}
              >
                <Menu.Item key="edit">
                  <IconEdit className="mr-1.5" />
                  编辑
                </Menu.Item>
                <Menu.Item key="delete">
                  <span className="text-[var(--color-error)]">
                    <IconDelete className="mr-1.5" />
                    删除
                  </span>
                </Menu.Item>
              </Menu>
            }
          >
            <Button
              type="text"
              size="mini"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              更多 <IconDown />
            </Button>
          </Dropdown>
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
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

      <PageSplitLayout
        rail={
          active ? (
            <SideRailPanel
              title="文件版本与指纹校验"
              extra={<StatusBadge tone={active.tone}>{active.version}</StatusBadge>}
            >
              <span className="font-medium mono block mb-2 break-all">{active.name}</span>
              <dl className="kv-dl">
                <dt>文件类型</dt>
                <dd>{active.kind}</dd>
                <dt>文件大小</dt>
                <dd className="tabular">{active.size}</dd>
                <dt>SHA-256</dt>
                <dd className="mono text-caption break-all">{active.sha256}</dd>
                <dt>存储端点</dt>
                <dd className="mono">{active.bucket}</dd>
                <dt>引用场景</dt>
                <dd>{active.usedBy}</dd>
              </dl>

              <div className="flex flex-col gap-2 mt-3">
                <Button
                  type="primary"
                  long
                  icon={<IconSend />}
                  onClick={() => onView('filedist')}
                >
                  将此文件批量分发到 CMDB 主机
                </Button>
                <Button
                  long
                  icon={<IconEye />}
                  onClick={() => setPreviewOpen(true)}
                >
                  预览文件基线内容
                </Button>
              </div>
            </SideRailPanel>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <SearchToolbar
            keyword={query}
            keywordPlaceholder="搜索文件名或引用场景"
            onKeywordChange={setQuery}
            inlineFilters={
              <Select
                style={{ width: 160 }}
                value={kindFilter}
                onChange={(val) => setKindFilter(val)}
                options={['全部类型', '配置文件', '采集器二进制', '初始化脚本', 'TLS 证书'].map(
                  (opt) => ({
                    label: opt,
                    value: opt,
                  }),
                )}
              />
            }
            hasActiveFilters={Boolean(query || kindFilter !== '全部类型')}
            onClearAll={() => {
              setQuery('');
              setKindFilter('全部类型');
            }}
          />

          <Card className="page-panel">
            <AppTable<ControlledFileItem>
              rowKey="id"
              data={filtered}
              columns={columns}
              scroll={{ x: 'max-content' }}
              pagination={false}
              emptyText="未找到匹配的受控文件"
              onRow={(record) => ({
                onClick: () => setSelectedId(record.id),
                className:
                  active?.id === record.id
                    ? 'cursor-pointer bg-[var(--brand-primary-muted)]'
                    : 'cursor-pointer',
              })}
            />
          </Card>
        </div>
      </PageSplitLayout>

      <AppModal
        visible={previewOpen}
        size="md"
        title={`受控文件基线预览 · ${active?.name ?? ''}`}
        onCancel={() => setPreviewOpen(false)}
        footer={
          <Space>
            <Button onClick={() => setPreviewOpen(false)}>关闭</Button>
            <Button
              type="primary"
              onClick={() => {
                setPreviewOpen(false);
                onView('filedist');
              }}
            >
              前往创建分发任务
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2.5">
          <div className="text-caption text-[var(--text-secondary)]">
            版本 <span className="mono">{active?.version ?? ''}</span> · SHA-256:{' '}
            <span className="mono">{active?.sha256 ?? ''}</span>
          </div>
          <pre className="p-3.5 rounded-[var(--radius-lg)] bg-[var(--panel-muted)] text-[var(--text-primary)] border border-[var(--panel-border)] mono text-caption leading-relaxed overflow-x-auto m-0">
            {active?.previewContent}
          </pre>
        </div>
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

      <ResourceFormModal
        visible={editFileTarget !== null}
        title={`编辑受控文件 · ${editFileTarget?.name ?? ''}`}
        subtitle="更新配置基线内容与版本号后将自动重算 SHA-256 摘要"
        submitLabel="保存新版本"
        fields={[
          {
            name: 'version',
            label: '版本号',
            required: true,
            defaultValue: editFileTarget?.version ?? 'v1',
          },
          {
            name: 'usedBy',
            label: '引用场景说明',
            required: true,
            defaultValue: editFileTarget?.usedBy ?? '',
          },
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

      <AppModal
        visible={deleteFileTarget !== null}
        size="sm"
        title="确认删除受控文件"
        onCancel={() => setDeleteFileTarget(null)}
        footer={
          <Space>
            <Button onClick={() => setDeleteFileTarget(null)}>取消</Button>
            <Button
              type="primary"
              status="danger"
              onClick={() => {
                if (!deleteFileTarget) return;
                setFiles((prev) => prev.filter((item) => item.id !== deleteFileTarget.id));
                onToast('受控文件已删除', deleteFileTarget.name);
                setDeleteFileTarget(null);
              }}
            >
              确认删除
            </Button>
          </Space>
        }
      >
        <div className="flex flex-col gap-2">
          {deleteFileTarget ? (
            <p className="m-0 font-medium text-[var(--text-primary)]">
              即将从受控文件库移除「{deleteFileTarget.name}」
            </p>
          ) : null}
          <p className="m-0 text-[var(--text-secondary)]">
            删除后该文件将从 prod-artifacts 分发候选库移除，已下发到远端主机的文件不受影响。
          </p>
        </div>
      </AppModal>
    </PageContainer>
  );
};

export default FileLibraryPage;
