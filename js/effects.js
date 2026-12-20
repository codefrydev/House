import * as T from 'three';
import { visible } from './model.js';

// These view-dependent effects live outside the measured and printable geometry.
export function effects(c, w) {
  const { scene, camera } = c;
  const clock = { value: 0 },
    day = { value: 1 },
    cloud = { value: 0 },
    direction = { value: new T.Vector3() };
  function shader(fragment, opts = {}) {
    return new T.ShaderMaterial({
      uniforms: { time: clock, sun: day, cloud, sunDir: direction },
      vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec2 st;
 varying vec3 world;
 void main(){
 st=uv;world=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 #include <logdepthbuf_vertex>
 }`,
      fragmentShader: `
 #include <common>
 #include <logdepthbuf_pars_fragment>
 varying vec2 st;
 varying vec3 world;
 uniform float time,sun,cloud;
 uniform vec3 sunDir;
 void main(){
 #include <logdepthbuf_fragment>
 ${fragment}
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
      ...opts,
    });
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(173, 36, 20),
    shader(
      `
 vec3 ray=normalize(world-cameraPosition);
 float height=max(0.,ray.y);
 vec3 noon=mix(vec3(1.45,1.33,1.12),vec3(.15,.45,.88),pow(height,.44));
 vec3 horizon=mix(vec3(.018,.028,.065),noon,sun);
 float glow=pow(max(0.,dot(ray,sunDir)),32.);
 horizon+=sun*glow*vec3(3.,2.05,1.23);
 horizon=mix(horizon,vec3(.28,.34,.42),.82*cloud);
 horizon=mix(vec3(.08,.10,.085)*(.09+sun),horizon,smoothstep(-.08,.02,ray.y));
 gl_FragColor=vec4(horizon,1.);`,
      { side: T.BackSide, depthWrite: false },
    ),
  );
  sky.renderOrder = -5;
  scene.add(sky);
  const flame = w.entries.find((e) => e.mat === c.matFlame);
  const fire = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.65),
    shader(
      `
 vec2 p=st;
 float wave=.08*sin(time*6.+p.y*6.)+.045*sin(17.*p.x+time*5.);
 float edge=abs(2.*p.x-1.+wave*p.y*4.);
 float f=1.-edge-.84*p.y+.18*sin(18.*p.x+3.*time+sin(10.*p.y-time*5.));
 float alpha=smoothstep(.02,.31,f)*(1.-smoothstep(.7,1.,p.y))*smoothstep(0.,.07,p.y);
 gl_FragColor=vec4(mix(vec3(3.,.14,.01),vec3(5.,2.2,.25),smoothstep(.12,.85,f)),alpha);
 `,
      { transparent: true, side: T.DoubleSide, depthWrite: false },
    ),
  );
  fire.position.set(1.85, 2.53, 26);
  fire.rotation.y = Math.PI / 2;
  const ember = new T.PointLight(0xff8225, 0, 6);
  ember.position.set(2.6, 2.25, 26);
  scene.add(fire, ember);
  const glows = w.lights.map((e) => {
    const halo = new T.Mesh(
      new T.PlaneGeometry(2.7, 2.7),
      shader(
        `
 float r=length(st-.5)*2.;
 gl_FragColor=vec4(vec3(1.,.78,.48),.28*pow(max(0.,1.-r),3.));`,
        { transparent: true, blending: T.AdditiveBlending, depthWrite: false },
      ),
    );
    scene.add(halo);
    return { e, halo };
  });
  const towards = new T.Vector3();
  return (dt, walking, realistic, sun, rain) => {
    clock.value += dt;
    day.value = sun;
    cloud.value = rain ? 1 : 0;
    direction.value.copy(c.dirLight.position).sub(c.dirLight.target.position).normalize();
    sky.visible = walking && realistic;
    sky.position.copy(camera.position);
    fire.visible = realistic && visible(flame.m);
    flame.m.material = fire.visible ? invisible : flame.mat;
    ember.intensity = fire.visible ? 2.8 + 0.6 * Math.sin(clock.value * 12) : 0;
    for (const { e, halo } of glows) {
      halo.visible = walking && realistic && visible(e.m) && e.mat.emissiveIntensity > 0.1;
      if (!halo.visible) continue;
      e.m.getWorldPosition(halo.position);
      towards.copy(camera.position).sub(halo.position);
      halo.visible = towards.length() < 19;
      halo.position.addScaledVector(towards.normalize(), 0.42);
      halo.quaternion.copy(camera.quaternion);
      halo.scale.setScalar(0.5 + e.mat.emissiveIntensity * 0.32);
    }
  };
}
const invisible = new T.MeshBasicMaterial({ visible: false });
