/** What an upscaler is held against: the small picture stretched, each pixel the mean of the four round it. */
export class Bilinear {
  private readonly pipe: GPURenderPipeline;
  private readonly sampler: GPUSampler;

  constructor(private readonly device: GPUDevice, format: GPUTextureFormat) {
    const module = device.createShaderModule({
      code: /* wgsl */ `
@group(0) @binding(0) var small: texture_2d<f32>;
@group(0) @binding(1) var linear: sampler;
struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  return V(vec4f(p, 0.0, 1.0), vec2f(0.5 + 0.5 * p.x, 0.5 - 0.5 * p.y));
}
@fragment fn fs(v: V) -> @location(0) vec4f { return vec4f(textureSampleLevel(small, linear, v.uv, 0.0).rgb, 1.0); }`,
    });
    this.pipe = device.createRenderPipeline({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format }] } });
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  }

  stretch(enc: GPUCommandEncoder, small: GPUTextureView, screen: GPUTextureView, timestampWrites?: GPURenderPassTimestampWrites): void {
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: screen, loadOp: 'clear', storeOp: 'store' }], timestampWrites });
    pass.setPipeline(this.pipe);
    pass.setBindGroup(0, this.device.createBindGroup({ layout: this.pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: small }, { binding: 1, resource: this.sampler }] }));
    pass.draw(3);
    pass.end();
  }
}
