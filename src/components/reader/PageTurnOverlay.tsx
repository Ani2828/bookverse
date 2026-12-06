"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { forwardRef, useRef } from "react";

const HTMLFlipBook = dynamic(() => import("react-pageflip"), { ssr: false });

type FlipHandle = {
  pageFlip: () => {
    flipNext: (corner?: "top" | "bottom") => void;
    flipPrev: (corner?: "top" | "bottom") => void;
  };
};

type PageFaceProps = {
  image: string;
  pageNumber: number;
  width: number;
  height: number;
  imageLeft: number;
  imageTop: number;
  imageWidth: number;
  imageHeight: number;
  mode: "day" | "sepia" | "night";
  brightness: number;
};

const PageFace = forwardRef<HTMLDivElement, PageFaceProps>(function PageFace(
  { image, pageNumber, width, height, imageLeft, imageTop, imageWidth, imageHeight, mode, brightness },
  ref
) {
  return (
    <div
      ref={ref}
      className="bookverse-pageflip-face"
      data-mode={mode}
      style={{ width, height, filter: `brightness(${brightness}%)` }}
    >
      <Image
        src={image}
        alt=""
        width={Math.max(1, Math.round(imageWidth))}
        height={Math.max(1, Math.round(imageHeight))}
        unoptimized
        draggable={false}
        style={{
          left: imageLeft,
          top: imageTop,
          width: imageWidth,
          height: imageHeight,
          filter: mode === "night" ? "invert(.88) hue-rotate(180deg)" : mode === "sepia" ? "sepia(.18) saturate(.9)" : undefined,
        }}
      />
      <span>{pageNumber}</span>
    </div>
  );
});

export function PageTurnOverlay({
  source,
  destination,
  direction,
  sourcePage,
  destinationPage,
  width,
  height,
  left,
  top,
  imageLeft,
  imageTop,
  imageWidth,
  imageHeight,
  mode,
  brightness,
  onComplete,
}: {
  source: string;
  destination: string;
  direction: "next" | "previous";
  sourcePage: number;
  destinationPage: number;
  width: number;
  height: number;
  left: number;
  top: number;
  imageLeft: number;
  imageTop: number;
  imageWidth: number;
  imageHeight: number;
  mode: "day" | "sepia" | "night";
  brightness: number;
  onComplete: () => void;
}) {
  const bookRef = useRef<FlipHandle | null>(null);
  const started = useRef(false);
  const completed = useRef(false);

  function finish() {
    if (completed.current) return;
    completed.current = true;
    onComplete();
  }

  function startFlip() {
    if (started.current) return;
    started.current = true;
    const pageFlip = bookRef.current?.pageFlip();
    if (!pageFlip) {
      finish();
      return;
    }
    if (direction === "next") pageFlip.flipNext("top");
    else pageFlip.flipPrev("top");
  }

  return (
    <div className="bookverse-pageflip-frame" style={{ left, top, width, height }}>
      <HTMLFlipBook
        ref={bookRef}
        className="bookverse-pageflip-engine"
        style={{}}
        width={width}
        height={height}
        size="fixed"
        minWidth={width}
        maxWidth={width}
        minHeight={height}
        maxHeight={height}
        startPage={direction === "next" ? 0 : 1}
        startZIndex={30}
        drawShadow
        maxShadowOpacity={0.32}
        flippingTime={820}
        usePortrait
        autoSize={false}
        showCover={false}
        showPageCorners={false}
        disableFlipByClick
        useMouseEvents={false}
        mobileScrollSupport={false}
        clickEventForward={false}
        swipeDistance={0}
        onInit={startFlip}
        onChangeState={(event: { data?: string }) => {
          if (started.current && event.data === "read") finish();
        }}
      >
        <PageFace
          image={direction === "next" ? source : destination}
          pageNumber={direction === "next" ? sourcePage : destinationPage}
          width={width}
          height={height}
          imageLeft={imageLeft}
          imageTop={imageTop}
          imageWidth={imageWidth}
          imageHeight={imageHeight}
          mode={mode}
          brightness={brightness}
        />
        <PageFace
          image={direction === "next" ? destination : source}
          pageNumber={direction === "next" ? destinationPage : sourcePage}
          width={width}
          height={height}
          imageLeft={imageLeft}
          imageTop={imageTop}
          imageWidth={imageWidth}
          imageHeight={imageHeight}
          mode={mode}
          brightness={brightness}
        />
      </HTMLFlipBook>
    </div>
  );
}
