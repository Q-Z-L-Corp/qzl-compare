export interface DroppedFileAssignment {
  left?: File;
  right?: File;
  ignoredCount: number;
}

export function assignDroppedFiles(
  targetSide: 'left' | 'right',
  files: File[],
): DroppedFileAssignment {
  const firstTwo = files.slice(0, 2);
  if (firstTwo.length === 0) return { ignoredCount: Math.max(0, files.length) };

  if (firstTwo.length === 1) {
    return targetSide === 'left'
      ? { left: firstTwo[0], ignoredCount: files.length - 1 }
      : { right: firstTwo[0], ignoredCount: files.length - 1 };
  }

  if (targetSide === 'left') {
    return { left: firstTwo[0], right: firstTwo[1], ignoredCount: files.length - 2 };
  }
  return { left: firstTwo[1], right: firstTwo[0], ignoredCount: files.length - 2 };
}
