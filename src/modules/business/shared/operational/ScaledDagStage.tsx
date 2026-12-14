import React, { useEffect, useRef, useState } from 'react';
import { Button, Space, Tooltip } from '@arco-design/web-react';
import { IconFullscreen, IconMinus, IconPlus } from '@arco-design/web-react/icon';

export interface ScaledDagStageProps {
  logicalWidth: number;
  logicalHeight: number;
  zoom: number | null;
  onZoomChange: (next: number | null) => void;
  toolbarLeft?: React.ReactNode;
  toolbarRight?: React.ReactNode;
  children: React.ReactNode;
}

const ScaledDagStage: React.FC<ScaledDagStageProps> = ({
  logicalWidth,
  logicalHeight,
  zoom,
  onZoomChange,
  toolbarLeft,
  toolbarRight,
  children,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const available = Math.max(320, el.clientWidth - 28);
      const nextFit = Math.min(1, Number((available / logicalWidth).toFixed(3)));
      setFitScale(nextFit);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [logicalWidth]);

  const scale = zoom ?? fitScale;
  const pct = Math.round(scale * 100);

  return (
    <div className="stage-viewport" ref={viewportRef}>
      <div className="canvas-tools-bar">
        <div className="flex items-center gap-2 pointer-events-auto">
          {toolbarLeft}
        </div>
        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--panel-border)] bg-[var(--panel-bg)] px-1.5 py-1 shadow-xs">
          {toolbarRight ? <Space size={4}>{toolbarRight}</Space> : null}
          <Tooltip content="缩小画布">
            <Button
              type="text"
              size="mini"
              icon={<IconMinus />}
              aria-label="缩小画布"
              onClick={() =>
                onZoomChange(Math.max(0.55, Number((scale - 0.1).toFixed(2))))
              }
            />
          </Tooltip>
          <span className="px-2 text-caption font-medium text-[var(--text-secondary)] tabular">
            {pct}%
          </span>
          <Tooltip content="放大画布">
            <Button
              type="text"
              size="mini"
              icon={<IconPlus />}
              aria-label="放大画布"
              onClick={() =>
                onZoomChange(Math.min(1.3, Number((scale + 0.1).toFixed(2))))
              }
            />
          </Tooltip>
          <Button
            type="text"
            size="mini"
            icon={<IconFullscreen />}
            onClick={() => onZoomChange(null)}
          >
            适应画布
          </Button>
        </div>
      </div>

      <div
        className="p-3"
        style={{
          width: logicalWidth * scale + 24,
          height: logicalHeight * scale + 24,
        }}
      >
        <div
          className="stage-scaler"
          style={{
            width: logicalWidth,
            height: logicalHeight,
            transform: `scale(${scale})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export default ScaledDagStage;
