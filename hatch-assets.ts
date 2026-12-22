import { createHash } from 'node:crypto'
import { deflateSync, inflateSync } from 'node:zlib'
import { hatchCompleteTrace } from './src/classic-looks.ts'

const knownMovies: Record<string, { sha256: string; firstFrame: number; lastFrame: number }> = {
  'blue-egg-first.swf': {
    sha256: 'daf4c48c3f7240237d30e68881f4b67c01476c13795cd1cb323dee959ac2b974',
    firstFrame: 652, lastFrame: 720,
  },
  'violet-egg-first.swf': {
    sha256: '65889b51d3b5828a1beee2bfec2b746b6c90e129d0058c50080b31dcab3a9d12',
    firstFrame: 681, lastFrame: 741,
  },
}

/** Plays the original shell opening after the web taps, with a trace at the end of that motion. */
export function prepareHatchMovie(name: string, source: Buffer): Buffer {
  const movie = knownMovies[name]
  if (!movie) return source
  if (createHash('sha256').update(source).digest('hex') !== movie.sha256) {
    throw new Error(`孵化动画源文件已变更，请重新核对破壳帧：${name}`)
  }

  const data = inflateSync(source.subarray(8))
  // The SWF stream starts with a bit-packed stage rectangle, frame rate and frame count.
  let offset = Math.ceil((5 + 4 * (data[0] >> 3)) / 8) + 4
  while (offset + 2 <= data.length) {
    const start = offset
    const tag = data.readUInt16LE(offset)
    offset += 2
    let length = tag & 63
    if (length === 63) {
      length = data.readUInt32LE(offset)
      offset += 4
    }
    const end = offset + length
    if (tag >> 6 === 82) {
      const abc = data.subarray(offset, end)
      const terminal = Buffer.from('0101010a0b08d0305d074f0700470000', 'hex')
      const method = abc.indexOf(terminal, 900)
      const constructorHeader = Buffer.from('0203010a0b11d030d049005d08', 'hex')
      const constructor = abc.indexOf(constructorHeader, method + terminal.length)
      if (method < 0 || constructor < 0) throw new Error(`找不到孵化动画的起止方法：${name}`)

      // Both movies share these ABC pool offsets and the same constructor layout.
      const trace = Buffer.from('trace')
      const message = Buffer.from(hatchCompleteTrace)
      const gotoAndPlay = Buffer.from('gotoAndPlay')
      const traceString = abc[12]
      const traceName = abc[854]
      const gotoName = traceName + 1
      const body = constructor + 6
      const endFrameIndex = movie.lastFrame - 1
      const jump = Buffer.of(0xd0, 0x25, (movie.firstFrame & 127) | 128, movie.firstFrame >> 7, 0x4f, gotoName, 1)
      const script = Buffer.concat([
        abc.subarray(0, 12), Buffer.of(traceString + 3), abc.subarray(13, 737),
        Buffer.of(trace.length), trace, Buffer.of(message.length), message,
        Buffer.of(gotoAndPlay.length), gotoAndPlay,
        abc.subarray(737, 854), Buffer.of(traceName + 2), abc.subarray(855, 900),
        Buffer.of(7, 4, traceString, 9, traceString + 2, 1), abc.subarray(900, method),
        // Increase max stack and append findpropstrict, pushstring, callpropvoid before returnvoid.
        Buffer.from('0102010a0b0fd0305d074f0700', 'hex'),
        Buffer.of(0x5d, traceName, 0x2c, traceString + 1, 0x4f, traceName, 1, 0x47, 0, 0),
        abc.subarray(method + terminal.length, constructor + 5), Buffer.of(17 + jump.length),
        // Move addFrameScript to the end of the shell opening, then start there from the first frame.
        abc.subarray(body, body + 8), Buffer.of((endFrameIndex & 127) | 128, endFrameIndex >> 7),
        abc.subarray(body + 10, body + 16), jump, abc.subarray(body + 16),
      ])
      const tagHeader = Buffer.alloc(6)
      tagHeader.writeUInt16LE((82 << 6) | 63)
      tagHeader.writeUInt32LE(script.length, 2)
      const updated = Buffer.concat([data.subarray(0, start), tagHeader, script, data.subarray(end)])
      const header = Buffer.from(source.subarray(0, 8))
      header.writeUInt32LE(updated.length + 8, 4)
      return Buffer.concat([header, deflateSync(updated)])
    }
    offset = end
  }
  throw new Error(`找不到孵化动画的脚本：${name}`)
}
