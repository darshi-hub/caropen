import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- Configuration ---
const CONFIG = {
    colors: {
        body: 0x111111,
        details: 0x00f3ff,
        glass: 0x000000,
        rims: 0x333333
    },
    neonIntensity: 2
};

// --- Scene Setup ---
const canvas = document.querySelector('#canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050505, 0.02);

// Camera
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(5, 2, 5);

// Controls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 3;
controls.maxDistance = 10;
controls.maxPolarAngle = Math.PI / 2 - 0.05; // Don't allow going below ground

// --- Materials ---
const materials = {
    body: new THREE.MeshPhysicalMaterial({
        color: CONFIG.colors.body,
        metalness: 0.9,
        roughness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        sheen: 0.5,
        sheenColor: 0xffffff
    }),
    glass: new THREE.MeshPhysicalMaterial({
        color: CONFIG.colors.glass,
        metalness: 0.9,
        roughness: 0.0,
        transmission: 0.2, // Some transparency
        transparent: true
    }),
    details: new THREE.MeshStandardMaterial({
        color: CONFIG.colors.details,
        emissive: CONFIG.colors.details,
        emissiveIntensity: CONFIG.neonIntensity
    }),
    rims: new THREE.MeshStandardMaterial({
        color: CONFIG.colors.rims,
        metalness: 0.8,
        roughness: 0.2
    }),
    tire: new THREE.MeshStandardMaterial({
        color: 0x111111,
        roughness: 0.9
    })
};

// --- Procedural Car Generator ---
function createProceduralCar() {
    const carGroup = new THREE.Group();

    // 1. Chassis/Body (Low Poly Cyberpunk Style)
    const bodyGeo = new THREE.BoxGeometry(1.8, 0.5, 4);
    
    // Modify vertices for a sleek shape
    // This is a manual manipulation to taper the front and top
    const pos = bodyGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const z = pos.getZ(i);
        
        // Taper front (z < -1)
        if (z < -1.5) {
            pos.setY(i, y * 0.4); // Flatten nose
        }
        
        // Slant windshield area (upper vertices)
        if (y > 0) {
            // Taper top width
            const x = pos.getX(i);
            pos.setX(i, x * 0.85);

            // Slant cabin front and back
            if (z > 0.5) pos.setZ(i, z - 0.4); // Back window slant
            if (z < -0.5) pos.setZ(i, z + 0.4); // Front windshield slant
        }
    }
    bodyGeo.computeVertexNormals();
    
    const bodyMesh = new THREE.Mesh(bodyGeo, materials.body);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyMesh.position.y = 0.5;
    carGroup.add(bodyMesh);

    // 2. Cabin/Glass
    const cabinGeo = new THREE.BoxGeometry(1.4, 0.4, 1.5);
    // Taper cabin
    const cabinPos = cabinGeo.attributes.position;
    for (let i = 0; i < cabinPos.count; i++) {
        const y = cabinPos.getY(i);
        if (y > 0) {
            const x = cabinPos.getX(i);
            const z = cabinPos.getZ(i);
            cabinPos.setX(i, x * 0.8);
            cabinPos.setZ(i, z * 0.85);
        }
    }
    cabinGeo.computeVertexNormals();
    const cabin = new THREE.Mesh(cabinGeo, materials.glass);
    cabin.position.set(0, 0.85, -0.2);
    carGroup.add(cabin);

    // 3. Neon Strips (Headlights/Taillights)
    // Front light
    const frontLightGeo = new THREE.BoxGeometry(1.4, 0.05, 0.1);
    const frontLight = new THREE.Mesh(frontLightGeo, materials.details);
    frontLight.position.set(0, 0.4, -1.95);
    carGroup.add(frontLight);

    // Rear light
    const rearLightGeo = new THREE.BoxGeometry(1.4, 0.05, 0.1);
    const rearMaterial = materials.details.clone();
    rearMaterial.color.setHex(0xff0000);
    rearMaterial.emissive.setHex(0xff0000);
    const rearLight = new THREE.Mesh(rearLightGeo, rearMaterial);
    rearLight.position.set(0, 0.6, 1.95);
    carGroup.add(rearLight);

    // 4. Wheels
    const wheelRef = new THREE.Group();
    const rimGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.25, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, materials.rims);
    
    const tireGeo = new THREE.TorusGeometry(0.35, 0.12, 16, 32);
    tireGeo.rotateY(Math.PI / 2); // Correct orientation for torus on wheel axis
    const tire = new THREE.Mesh(tireGeo, materials.tire);
    
    wheelRef.add(rim, tire);
    wheelRef.traverse(o => { o.castShadow = true; });

    // Positions
    const wheelPositions = [
        { x: -0.85, z: -1.2 }, // Front Left
        { x: 0.85, z: -1.2 },  // Front Right
        { x: -0.85, z: 1.2 },  // Rear Left
        { x: 0.85, z: 1.2 }    // Rear Right
    ];

    wheelPositions.forEach(pos => {
        const wheel = wheelRef.clone();
        wheel.position.set(pos.x, 0.35, pos.z);
        carGroup.add(wheel);
    });

    // 5. Underglow
    const underglowGeo = new THREE.PlaneGeometry(1.8, 3.8);
    const underglowMat = new THREE.MeshBasicMaterial({ 
        color: CONFIG.colors.details, 
        transparent: true, 
        opacity: 0.2,
        side: THREE.DoubleSide
    });
    const underglow = new THREE.Mesh(underglowGeo, underglowMat);
    underglow.rotation.x = -Math.PI / 2;
    underglow.position.y = 0.05;
    carGroup.add(underglow);

    return carGroup;
}

const car = createProceduralCar();
scene.add(car);

// --- Environment ---
// Grid Floor
const gridHelper = new THREE.GridHelper(50, 50, 0x111111, 0x111111);
scene.add(gridHelper);

// Reflective Floor Plane
const planeGeo = new THREE.PlaneGeometry(200, 200);
const planeMat = new THREE.MeshStandardMaterial({ 
    color: 0x050505,
    roughness: 0.1,
    metalness: 0.5
});
const floor = new THREE.Mesh(planeGeo, planeMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
scene.add(ambientLight);

// Key Light (Blue/Cyan)
const keyLight = new THREE.SpotLight(0x00f3ff, 100);
keyLight.position.set(10, 10, 5);
keyLight.angle = Math.PI / 6;
keyLight.penumbra = 0.5;
keyLight.castShadow = true;
keyLight.shadow.bias = -0.0001;
scene.add(keyLight);

// Rim Light (Purple)
const rimLight = new THREE.PointLight(0xbd00ff, 50);
rimLight.position.set(-5, 2, -5);
scene.add(rimLight);

// --- Animation ---
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    
    const time = clock.getElapsedTime();

    // Floating animation
    car.position.y = Math.sin(time * 1.5) * 0.02;

    // Optional: Rotate wheels if we wanted it to look like it's driving
    // For showroom, maybe just slow rotate
    // car.rotation.y = time * 0.1; 

    controls.update();
    renderer.render(scene, camera);
}

// --- Init & Resize ---
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Hide loader
setTimeout(() => {
    document.getElementById('loader').style.opacity = '0';
    setTimeout(() => {
        document.getElementById('loader').style.display = 'none';
        // Auto-rotate entry
        controls.autoRotate = true;
        controls.autoRotateSpeed = 2.0;
    }, 500);
}, 1500);

animate();
