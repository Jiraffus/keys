import * as THREE from 'three';

export function createScene(container) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) {
    container.classList.add('scene-fallback');
    return () => {};
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    container.classList.add('scene-fallback');
    return () => {};
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  camera.position.set(0, 0, 12);
  const contours = new THREE.Group();
  scene.add(contours);
  const lines = [];
  for (let ring = 0; ring < 39; ring++) {
    const level = ring / 38;
    const points = [];
    for (let index = 0; index < 144; index++) {
      const angle = index * Math.PI / 72;
      const radius = (0.25 + 2.85 * level) *
        (1 + 0.16 * Math.sin(angle * 3 + level * 4) + 0.09 * Math.cos(angle * 5 - level * 3));
      points.push(new THREE.Vector3(
        radius * Math.cos(angle) * 1.13 + Math.sin(level * 4) * .53,
        radius * Math.sin(angle) * .82 + Math.cos(level * 6) * .3,
        1.8 * (1 - level) ** 2 + Math.sin(angle * 2 + 5 * level) * .37 * level,
      ));
    }
    const opacity = 0.28 + 0.36 * (1 - level);
    const material = new THREE.LineBasicMaterial({
      color: new THREE.Color().setHSL(.075 + level * .02, .24, .56 - level * .19),
      opacity, transparent: true, depthWrite: false,
    });
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), material);
    contours.add(line);
    lines.push({ line, opacity });
  }

  const specks = Array.from({ length: 92 }, (_, index) => {
    const angle = index * 2.39996;
    const radius = 1.4 + (index * 17 % 97) / 28;
    return new THREE.Vector3(Math.cos(angle) * radius * 1.35, Math.sin(angle) * radius * .62, (index % 9) * .26 - 1);
  });
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(specks),
    new THREE.PointsMaterial({ color: '#c4aa95', transparent: true, opacity: .43, size: .035, depthWrite: false }),
  );
  scene.add(stars);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  container.append(renderer.domElement);

  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (motion.matches) renderer.render(scene, camera);
  }).observe(container);

  let pulse = 0;
  let frame = 0;
  let start;
  function draw(now) {
    start ??= now;
    const seconds = motion.matches ? 0 : (now - start) / 1000;
    contours.rotation.set(.61 + Math.sin(seconds * .57) * .12, -.15 + Math.sin(seconds * .4) * .2, -.43 + Math.sin(seconds * .35) * .08);
    contours.position.set(.35, -.15, 0);
    contours.scale.setScalar(1 + pulse * .045);
    stars.rotation.z = seconds * .027;
    for (const { line, opacity } of lines) line.material.opacity = Math.min(1, opacity + pulse * .24);
    pulse *= .91;
    renderer.render(scene, camera);
    if (!motion.matches) frame = requestAnimationFrame(draw);
  }

  motion.addEventListener('change', () => {
    cancelAnimationFrame(frame);
    if (motion.matches) pulse = 0;
    draw(performance.now());
  });
  draw(performance.now());
  return (amount) => {
    if (!motion.matches) pulse = Math.min(1.3, pulse + amount);
  };
}
