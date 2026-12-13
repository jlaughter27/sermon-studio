import React from "react";
import { useVideoConfig } from "remotion";
import { computeSafeBox } from "./churchConfig";

export function useSafeBox() {
  const { width, height } = useVideoConfig();
  return React.useMemo(() => computeSafeBox(width, height), [width, height]);
}

export const SafeBox: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  showGuides?: boolean;
}> = ({ children, style, showGuides = false }) => {
  const { width, height } = useVideoConfig();
  const box = useSafeBox();

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          textWrap: "balance",
          boxSizing: "border-box",
          ...style,
        }}
      >
        {children}
      </div>
      {showGuides && (
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 9999 }}
        >
          <rect
            x={box.left}
            y={box.top}
            width={box.width}
            height={box.height}
            fill="none"
            stroke="#00ffd5"
            strokeWidth={2}
            strokeDasharray="10 6"
            opacity={0.75}
          />
        </svg>
      )}
    </>
  );
};
