import {Mp3Encoder} from './lamejs/lamejs.js';

export function encode(channels, rate, progress) {
  const encoder = new Mp3Encoder(channels.length, rate, 192);
  const chunks = [];
  const length = channels[0].length;
  for (let i = 0; i < length; i += 1152) {
    const frames = channels.map(channel => Int16Array.from(channel.subarray(i,i+1152),
      x => Math.min(32767,Math.max(-32768,Math.round(x*32768)))));
    const bytes = encoder.encodeBuffer(...frames);
    if (bytes.length) chunks.push(bytes);
    if (i % (1152*32) === 0) progress(Math.floor(i*100/length));
  }
  chunks.push(encoder.flush());
  return new Blob(chunks,{type:'audio/mpeg'});
}

if (typeof self !== 'undefined') self.onmessage = ({data}) => {
  const blob = encode(data.channels,data.rate,percent => self.postMessage({percent}));
  self.postMessage({blob});
};
