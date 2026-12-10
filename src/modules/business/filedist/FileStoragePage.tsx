import React, { useState } from 'react';
import { Activity, Database, Edit3, HardDrive, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import {
  LegacyAppModal,
  LegacyAppTable,
  LegacyPageContainer,
  LegacyPageSplitLayout,
  LegacySideRailPanel,
} from '../../../components';
import type { Tone } from '../../../core/router/types';
import {
  BusinessPageHeader,
  MetricCardGrid,
  ResourceFormModal,
  StatusBadge,
} from '../shared';

interface StorageBackendRecord {
  id: string;
  name: string;
  driver: 'S3 / MinIO' | '对象存储 OSS' | '本地高速缓存';
  endpoint: string;
  bucket: string;
  usage: string;
  retentionDays: number;
  maskedAk: string;
  status: string;
  tone: Tone;
}

const INITIAL_STORAGES: StorageBackendRecord[] = [
  {
    id: 'st-1',
    name: 'prod-artifacts',
    driver: 'S3 / MinIO',
    endpoint: 'https://minio.prod.pantheon.internal:9000',
    bucket: 'pantheon-prod-artifacts',
    usage: '620 GB / 2.0 TB (31%)',
    retentionDays: 180,
    maskedAk: 'AKIA••••••••7F2Q (只写加密)',
    status: '读写健康',
    tone: 'ok',
  },
  {
    id: 'st-2',
    name: 'obs-agent-packages',
    driver: 'S3 / MinIO',
    endpoint: 'https://minio.prod.pantheon.internal:9000',
    bucket: 'pantheon-observability-agents',
    usage: '48 GB / 500 GB (9.6%)',
    retentionDays: 365,
    maskedAk: 'AKIA••••••••9B1C (只写加密)',
    status: '读写健康',
    tone: 'ok',
  },
  {
    id: 'st-3',
    name: 'bastion-local-relay',
    driver: '本地高速缓存',
    endpoint: 'file:///data/pantheon/filedist-relay',
    bucket: 'local-nvme-cache',
    usage: '18 GB / 100 GB (18%)',
    retentionDays: 30,
    maskedAk: '宿主系统卷 IAM 免密',
    status: '读写健康',
    tone: 'ok',
  },
];

const FileStoragePage: React.FC<{
  onToast: (title: string, desc: string) => void;
}> = ({ onToast }) => {
  const [storages, setStorages] = useState<StorageBackendRecord[]>(INITIAL_STORAGES);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_STORAGES[0].id);
  const [createOpen, setCreateOpen] = useState(false);
  const [editStorageTarget, setEditStorageTarget] = useState<StorageBackendRecord | null>(null);
  const [deleteStorageTarget, setDeleteStorageTarget] = useState<StorageBackendRecord | null>(null);

  const active = storages.find((s) => s.id === selectedId) ?? storages[0];

  return (
    <LegacyPageContainer>
      <BusinessPageHeader
        eyebrow="部署与分发 / 存储配置"
        title="制品存储后端与生命周期"
        description="配置受控文件库与组件离线包依赖的 S3 / MinIO 对象存储端点及保留周期；对象存储 AccessKey/SecretKey 全程只写脱敏托管"
        action="接入存储后端"
        onAction={() => setCreateOpen(true)}
        onSecondaryAction={(msg) => onToast(msg, '存储配置')}
      />

      <MetricCardGrid
        variant="strip"
        items={[
          { label: '存储端点', value: `${storages.length} 个`, note: '全部读写探测正常', tone: 'ok' },
          { label: '总可用容量', value: '2.6 TB', note: '当前综合使用率 26.4%' },
          { label: '凭据脱敏保护', value: '100% 掩码', note: 'S3 SecretKey 永不回显', tone: 'ok' },
          { label: '默认历史保留', value: '180 天', note: '被活跃部署模板引用对象自动豁免清理' },
        ]}
      />

      <LegacyPageSplitLayout
        rightRail={
          <LegacySideRailPanel
            title="存储桶详情与探活"
            extra={<StatusBadge tone={active.tone}>{active.status}</StatusBadge>}
          >
            <div className="flex items-center gap-2 mb-2">
              <Database size={15} className="text-[var(--primary)]" />
              <strong className="mono text-[14px]">{active.name}</strong>
            </div>
            <dl className="kv-dl">
              <dt>存储驱动</dt>
              <dd>{active.driver}</dd>
              <dt>服务端点</dt>
              <dd className="mono text-[12px] break-all">{active.endpoint}</dd>
              <dt>Bucket 名称</dt>
              <dd className="mono">{active.bucket}</dd>
              <dt>访问凭证</dt>
              <dd className="mono text-[#067647]">{active.maskedAk}</dd>
              <dt>容量水位</dt>
              <dd className="mono">{active.usage}</dd>
              <dt>生命周期保留</dt>
              <dd>{active.retentionDays} 天自动归档</dd>
            </dl>

            <button
              type="button"
              className="btn btn-primary btn-wide mt-3"
              onClick={() =>
                onToast(
                  `存储桶「${active.name}」读写校验通过`,
                  `HEAD Bucket 耗时 8ms · 多分片上传与签名下载正常`,
                )
              }
            >
              <Activity size={14} />
              <span>执行读写连通性探测</span>
            </button>
          </LegacySideRailPanel>
        }
      >
        <section className="col-main">
          <div className="card-head">
            <div className="card-head-title">
              <strong>制品与分发存储端点</strong>
              <small>支撑受控文件库与组件安装离线包高速并发拉取</small>
            </div>
          </div>

          <LegacyAppTable>
            <thead>
              <tr>
                <th>存储标识 / Bucket</th>
                <th>驱动类型</th>
                <th>连接端点</th>
                <th>容量使用</th>
                <th>保留周期</th>
                <th>状态</th>
                <th className="whitespace-nowrap">操作</th>
              </tr>
            </thead>
            <tbody>
              {storages.map((s) => (
                <tr
                  key={s.id}
                  className={active.id === s.id ? 'selected' : ''}
                  onClick={() => setSelectedId(s.id)}
                >
                  <td>
                    <div className="cell-primary">
                      <span className="record-badge-icon">
                        <HardDrive size={14} />
                      </span>
                      <div>
                        <strong className="block mono text-[13px]">{s.name}</strong>
                        <small className="mono text-[12px] text-[var(--text-muted)]">
                          {s.bucket}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>{s.driver}</td>
                  <td className="mono text-[12px]">{s.endpoint}</td>
                  <td className="mono text-[12px]">{s.usage}</td>
                  <td>{s.retentionDays} 天</td>
                  <td>
                    <StatusBadge tone={s.tone}>{s.status}</StatusBadge>
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToast(`存储端点 ${s.name} 探活正常`, 'S3 签名握手 7ms');
                        }}
                      >
                        测活
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditStorageTarget({ ...s });
                        }}
                      >
                        <Edit3 size={12} />
                        <span>编辑</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-[var(--danger)]"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteStorageTarget(s);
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

      <ResourceFormModal
        visible={createOpen}
        title="接入新 S3 / 对象存储端点（凭据只写脱敏）"
        subtitle="提交后的 AccessKey / SecretKey 将自动加密托管，不在界面回显"
        submitLabel="验证并保存"
        fields={[
          { name: 'name', label: '存储标识名', required: true, placeholder: '例如：dr-backup-s3' },
          {
            name: 'driver',
            label: '存储驱动',
            type: 'select',
            options: ['S3 / MinIO', '对象存储 OSS', '本地高速缓存'],
            required: true,
          },
          {
            name: 'endpoint',
            label: 'Endpoint 地址',
            required: true,
            defaultValue: 'https://s3-dr.pantheon.internal:9000',
          },
          { name: 'bucket', label: 'Bucket 名称', required: true, defaultValue: 'pantheon-dr-files' },
          { name: 'secret', label: 'AccessKey / SecretKey（自动掩码保护）', required: true, placeholder: '输入密钥后自动脱敏...' },
        ]}
        onCancel={() => setCreateOpen(false)}
        onSubmit={(vals) => {
          const created: StorageBackendRecord = {
            id: `st-${Date.now().toString().slice(-4)}`,
            name: vals.name.trim(),
            driver: vals.driver as StorageBackendRecord['driver'],
            endpoint: vals.endpoint.trim(),
            bucket: vals.bucket.trim(),
            usage: '0 GB / 1.0 TB (0%)',
            retentionDays: 180,
            maskedAk: 'AKIA••••••••(已脱敏保护)',
            status: '读写健康',
            tone: 'ok',
          };
          setStorages((prev) => [created, ...prev]);
          setSelectedId(created.id);
          setCreateOpen(false);
          onToast(`已接入存储后端「${created.name}」`, `${created.endpoint} · 密钥已脱敏`);
        }}
      />
      <ResourceFormModal
        visible={editStorageTarget !== null}
        title={`编辑存储后端 · ${editStorageTarget?.name ?? ''}`}
        subtitle="支持更新 Endpoint、Bucket 及归档保留天数（密钥保持只写脱敏保护）"
        submitLabel="保存修改"
        fields={[
          {
            name: 'driver',
            label: '存储驱动',
            type: 'select',
            options: ['S3 / MinIO', '对象存储 OSS', '本地高速缓存'],
            defaultValue: editStorageTarget?.driver ?? 'S3 / MinIO',
            required: true,
          },
          { name: 'endpoint', label: 'Endpoint 地址', required: true, defaultValue: editStorageTarget?.endpoint ?? '' },
          { name: 'bucket', label: 'Bucket 名称', required: true, defaultValue: editStorageTarget?.bucket ?? '' },
          {
            name: 'retentionDays',
            label: '历史保留天数',
            required: true,
            defaultValue: String(editStorageTarget?.retentionDays ?? 180),
          },
        ]}
        onCancel={() => setEditStorageTarget(null)}
        onSubmit={(vals) => {
          if (!editStorageTarget) return;
          setStorages((prev) =>
            prev.map((item) =>
              item.id === editStorageTarget.id
                ? {
                    ...item,
                    driver: vals.driver as StorageBackendRecord['driver'],
                    endpoint: vals.endpoint.trim() || item.endpoint,
                    bucket: vals.bucket.trim() || item.bucket,
                    retentionDays: Number(vals.retentionDays) || item.retentionDays,
                  }
                : item,
            ),
          );
          onToast('存储后端已更新', `${editStorageTarget.name} (${vals.bucket})`);
          setEditStorageTarget(null);
        }}
      />

      <LegacyAppModal
        visible={deleteStorageTarget !== null}
        size="sm"
        title="确认解绑并删除存储后端"
        subtitle={deleteStorageTarget ? `即将解绑存储后端「${deleteStorageTarget.name}」` : ''}
        onCancel={() => setDeleteStorageTarget(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleteStorageTarget(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (!deleteStorageTarget) return;
                setStorages((prev) => prev.filter((item) => item.id !== deleteStorageTarget.id));
                onToast('已删除存储后端配置', deleteStorageTarget.name);
                setDeleteStorageTarget(null);
              }}
            >
              确认删除
            </button>
          </>
        }
      >
        <p className="text-[14px] text-[var(--text-secondary)] m-0">
          删除仅解除平台与该存储端点的挂载连接，不会清空底层 S3/MinIO Bucket 内的既有对象。
        </p>
      </LegacyAppModal>
    </LegacyPageContainer>
  );
};

export default FileStoragePage;
