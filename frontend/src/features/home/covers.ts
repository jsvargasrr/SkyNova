const covers: Record<string, string> = {
  CTG: '/destinations/ctg.jpg',
  SMR: '/destinations/smr.jpg',
  ADZ: '/destinations/adz.jpg',
  PTY: '/destinations/pty.jpg',
  BAQ: '/destinations/baq.jpg',
  MIA: '/destinations/mia.jpg',
  CLO: '/destinations/clo.jpg',
  CUN: '/destinations/cun.jpg',
  PUJ: '/destinations/puj.jpg',
  MTR: '/destinations/mtr.jpg',
  BOG: '/destinations/bog.jpg',
  MDE: '/destinations/mde.jpg',
};

export function destinationCover(code: string): string | undefined {
  return covers[code];
}
