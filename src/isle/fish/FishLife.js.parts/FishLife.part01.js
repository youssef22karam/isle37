// Marine life: the fishes project's procedural fishes, living in the island's water.
//
// A fish here is the fishes project's own build (engine/build.ts: body loft, fins, eyes, gills, mouth, painted
// skin — or a generated species from gen/) placed in the world at its real size, lit by the sea (FishMaterial.js)
// and swum by this file:
//
//   gaits     every species swims as its kind does — a tuna never stops, a wrasse rows and hovers, a ray glides,
//             a frogfish sits, a seahorse drifts upright. The tail-beat clock runs at the rate the swimming speed
//             needs (stride length), so a fish never skates: slow fish beat slowly, a dart beats fast.
//   the body  the Viewer's animation loop of the fishes project, per fish: two-phase respiration (buccal pump,
//             opercular pump), feeding strikes, saccadic eyes with fixational drift, fins on their own clock.
//   the water each frame the surface over a fish is read from the same waves the sea draws (WaterSheets.surfaceAt,
//             at the snout, the middle and the tail). The fish heaves with the swell, less the deeper it is, and
//             is never left above a trough: no part of it is higher than the lowest water over it. The bed (the
//             terrain, or the kelp world's rock) is its floor, and it turns away from water too shallow for it.
//   frozen    a fish can be held where it is (it swims on the spot, as in the fishes project's viewer) and looked
//             at closely with an orbiting camera at that viewer's field of view.
import { Group, Vector3, Quaternion, Box3 } from '../engine/index.js';
import { G } from '../engine/render/Frame.js';
import { MURK_END } from '../marine/SeakelpMath.js';
import { Mesh } from './three.js';
import { buildFish } from './engine/build';
import { SPECIES } from './data/species';
import { discover } from './gen/discover';
import { HABITATS } from './gen/habitats';
import { finalizeFish, flushFishTextures, cloneFishMaterial, cloneFishUniforms, materialsOf } from './FishMaterial.js';
const clamp = ( x, a = 0, b = 1 ) => Math.min( b, Math.max( a, x ) );
const lerp = ( a, b, t ) => a + ( b - a ) * t;
const sm = ( x ) => x * x * ( 3 - 2 * x );
const damp = ( k, dt ) => 1 - Math.exp( - k * dt );
const TAU = Math.PI * 2;
const wrapPi = ( a ) => a - TAU * Math.round( a / TAU );
const rnd = ( a, b ) => a + Math.random() * ( b - a );
const X = new Vector3( 1, 0, 0 ), Y = new Vector3( 0, 1, 0 ), Z = new Vector3( 0, 0, 1 );
const _v = new Vector3(), _d = new Vector3(), _qa = new Quaternion(), _qb = new Quaternion(), _S = {};
// where a camera looks (the engine's cameras look down their -z)
const lookDir = ( camera, out ) => out.set( 0, 0, - 1 ).applyQuaternion( camera.quaternion );
export const MAX_FISH = 24;
const SURGE_DECAY = 6; // m: how fast the swell's heave dies out with depth
const FOLLOW_AT = 15; // m: farther from the diver than this, a fish's home water comes along
const VIEW_FOV = 32; // degrees: the fishes project's viewer
// How each swimming mode lives (engine/types.ts SwimSpec.mode).
//   cruise, burst  body lengths per second of a 30 cm fish (larger fish swim fewer lengths, smaller more)
//   stride         body lengths travelled per tail beat: sets the tail-beat clock from the speed
//   turn           rad/s at cruising speed;  pivot: share of that it can turn without way on (paired-fin swimmers 1)
//   keep           share of cruising speed it never drops below (ram ventilators cannot stop)
//   w              what it does next: cruise, hover, dart, glide (coast with a still body), rest
const GAITS = {
	carangiform: { cruise: 0.95, burst: 3.2, stride: 0.62, turn: 1.7, pivot: 0.35, keep: 0.1, pitch: 0.5, bank: 0.32, w: [ 5, 2, 1, 1, 0 ] },
	subcarangiform: { cruise: 0.75, burst: 2.6, stride: 0.58, turn: 1.9, pivot: 0.5, keep: 0, pitch: 0.5, bank: 0.28, w: [ 4, 3, 1, 1, 0 ] },
	thunniform: { cruise: 1.45, burst: 4.2, stride: 0.78, turn: 1.0, pivot: 0, keep: 0.6, pitch: 0.35, bank: 0.5, w: [ 6, 0, 1.2, 2, 0 ] },
	anguilliform: { cruise: 0.5, burst: 1.5, stride: 0.42, turn: 2.2, pivot: 0.6, keep: 0, pitch: 0.6, bank: 0.08, w: [ 4, 2, 0.6, 0, 1 ] },
	ostraciiform: { cruise: 0.42, burst: 1.3, stride: 0.34, turn: 2.4, pivot: 1, keep: 0, pitch: 0.3, bank: 0.04, w: [ 3, 4, 0.5, 0, 0 ] },
	labriform: { cruise: 0.6, burst: 2.0, stride: 0.5, turn: 2.6, pivot: 1, keep: 0, pitch: 0.5, bank: 0.18, w: [ 3.5, 3.5, 1, 0.5, 0 ] },
	rajiform: { cruise: 0.6, burst: 1.5, stride: 0.7, turn: 0.9, pivot: 0.1, keep: 0.3, pitch: 0.3, bank: 0.55, w: [ 5, 0.6, 0.4, 3, 0.6 ] },
	syngnathiform: { cruise: 0.14, burst: 0.3, stride: 0.2, turn: 1.0, pivot: 1, keep: 0, pitch: 0.1, bank: 0, w: [ 2, 6, 0, 0, 1 ] },
	selachian: { cruise: 0.62, burst: 2.6, stride: 0.66, turn: 0.85, pivot: 0, keep: 0.5, pitch: 0.3, bank: 0.4, w: [ 6, 0, 0.8, 2.2, 0 ] },
	still: { cruise: 0.22, burst: 1.6, stride: 0.4, turn: 1.4, pivot: 0.8, keep: 0, pitch: 0.25, bank: 0.04, w: [ 1, 3, 0.3, 0, 6 ] },
	ornate: { cruise: 0.32, burst: 1.0, stride: 0.42, turn: 1.5, pivot: 0.9, keep: 0, pitch: 0.3, bank: 0.1, w: [ 3, 5, 0.3, 0.6, 0 ] },
};
const MODES = [ 'cruise', 'hover', 'dart', 'glide', 'rest' ];
const LASTS = { cruise: [ 4, 10 ], hover: [ 2.5, 7 ], dart: [ 0.6, 1.4 ], glide: [ 1.5, 4 ], rest: [ 6, 18 ] };
const MODE_LABEL = { cruise: 'cruising', hover: 'hovering', dart: 'darting', glide: 'gliding', rest: 'resting', held: 'held' };
// The fishes project's view directions (Viewer.tsx frame()), in the fish's own frame: +x the snout, +y up.
//   [ direction, distance as a share of the whole-fish fit, where along the body it looks (-1 tail .. 1 snout) ]
const VIEWS = {
	side: [ [ 0, 0.028, 1 ], 1, 0 ],
	three: [ [ 0.48, 0.21, 0.95 ], 1, 0 ],
	front: [ [ 0.91, 0.08, 0.47 ], 0.62, 0.55 ],
	portrait: [ [ 0.52, 0.16, 0.92 ], 0.45, 0.62 ],
	gills: [ [ 0.18, 0.06, 1 ], 0.42, 0.45 ],
	tail: [ [ - 0.12, 0.08, 1 ], 0.5, - 0.7 ],
	top: [ [ 0.001, 1, 0.02 ], 1, 0 ],
	below: [ [ 0.2, - 0.94, 0.32 ], 1, 0 ],
};
let UID = 0;
class Fish {
	constructor( life, family, build, o ) {
		this.uid = ++ UID;
		this.life = life;
		this.family = family;
		this.build = build;
		const sp = this.sp = build.model.sp;
		this.name = o.name || sp.name;
		this.sci = o.sci || sp.sci || '';
		this.horse = !! sp.horse;
		this.gait = GAITS[ sp.swim && sp.swim.mode ] || GAITS.carangiform;
		this.lenM = Math.max( 0.012, ( sp.lenM || 0.3 ) * o.size );
		this.scale = this.lenM / 2; // the model is two units from snout to tail base
		const box = family.box;
		this.half = { x: ( box.max.x - box.min.x ) * 0.5 * this.scale, y: ( box.max.y - box.min.y ) * 0.5 * this.scale, z: ( box.max.z - box.min.z ) * 0.5 * this.scale };
		this.bodyLen = Math.max( this.half.x * 2, this.lenM * 0.5 );
		this.radius = build.radius * this.scale;
		// larger fish swim fewer body lengths a second and turn more slowly
		this.sizeK = clamp( Math.pow( this.bodyLen / 0.3, - 0.35 ), 0.22, 1.7 );
		this.turnK = clamp( this.sizeK * 1.4, 0.3, 1.2 );
		// lies on the bed when it rests: flatfishes, sit-and-wait fishes, the rays that are not soarers
		this.benthic = sp.plan === 'flatR' || sp.plan === 'flatL' || ( sp.swim && sp.swim.mode === 'still' ) || ( sp.plan === 'ray' && build.wing < 0.2 );
		// tail beats (or wing beats) per second when the animation clock runs at 1
		this.beat0 = Math.max( 0.05, ( sp.plan === 'ray' ? build.uniforms.uWingF.value : build.swim.freq ) / TAU );
		this.holder = new Group();
		this.holder.name = 'fish:' + this.name;
		this.holder.add( build.group );
		this.holder.scale.setScalar( this.scale );
		this.late = [];
		build.group.traverse( ( m ) => { if ( m.isMesh && materialsOf( m ).some( ( x ) => x.transparent ) ) this.late.push( [ m, m.renderOrder || 0 ] ); } );
		this.pos = new Vector3();
		this.home = new Vector3();
		this.goal = new Vector3();
		this.safe = new Vector3();
		this.yaw = 0; this.pitch = 0; this.roll = 0; this.yawRate = 0; this.speed = 0;
		this.hoverYaw = 0;
		this.mode = 'cruise';
		this.timer = 0;
		this.frozen = false;
		this.surge = 0;
		this.rate = 1; this.ampK = 1; this.wingK = 1;
		// the Viewer's state, per fish (out of step with its neighbours)
		this.anim = { swim: true, fins: true, eyes: true, breathe: true };
		this.t = rnd( 0, 30 ); this.ft = rnd( 0, 30 ); this.clock = rnd( 0, 60 ); this.bt = rnd( 0, 10 );
		this.feedT = rnd( 10, 45 ); this.strikeT = Infinity; this.jaw = 0; this.flare = 0;
		this.sac = 0; this.gz = [ 0.15, 0, 0.15, 0 ]; this.tg = [ 0.15, 0, 0.15, 0 ];
		this.revealT = 0;
		this.lamp = false;
		build.uniforms.uCaustic.value = 0; // the sea's own caustics fall on the fish (isle's lighting)
		build.uniforms.uReveal.value = 0;
		build.uniforms.uRevealR.value = build.radius * 1.08;
	}
	get cruise() { return this.gait.cruise * this.sizeK * this.bodyLen; }
	get burst() { return this.gait.burst * this.sizeK * this.bodyLen; }
	// how much room the fish needs above and below its middle, as it is pitched and banked now
	get reach() { return this.half.y * Math.abs( Math.cos( this.pitch ) ) + this.half.x * Math.abs( Math.sin( this.pitch ) ) + this.half.z * Math.abs( Math.sin( this.roll ) ); }
	place( p, yaw ) {
		this.pos.copy( p ); this.home.copy( p ); this.goal.copy( p ); this.safe.copy( p );
		this.yaw = this.hoverYaw = yaw;
		this.speed = this.cruise * 0.5;
		this.mode = 'cruise';
		this.timer = 0;
	}
	// what to do next, as the species would
	choose() {
		const g = this.gait, w = g.w.slice(), env = this.life.column( this.pos.x, this.pos.z, this.pos.y, this );
		if ( this.mode === 'dart' ) w[ 2 ] = 0;
		if ( this.mode === 'rest' ) w[ 4 ] *= 0.25;
		// a benthic fish only settles where the bed is near
		if ( this.benthic && this.pos.y - env.lo > 12 ) w[ 4 ] = 0;
		let sum = 0;
		for ( const x of w ) sum += x;
		let r = Math.random() * sum, k = 0;
		while ( k < 4 && ( r -= w[ k ] ) > 0 ) k ++;
		this.mode = MODES[ k ];
		this.timer = rnd( LASTS[ this.mode ][ 0 ], LASTS[ this.mode ][ 1 ] );
		this.hoverYaw = this.yaw + rnd( - 0.5, 0.5 );
		if ( this.mode === 'cruise' || this.mode === 'dart' || this.mode === 'glide' ) this.pickGoal();
		else this.goal.copy( this.pos );
	}
	pickGoal() {
		const life = this.life, R = life.homeRadius( this ), V = clamp( 1.2 * this.bodyLen + 0.8, 0.6, 6 );
		const dart = this.mode === 'dart';
		for ( let i = 0; i < 6; i ++ ) {
			const a = this.yaw + rnd( - 1, 1 ) * ( dart ? 0.6 : 1.3 + i * 0.3 ), d = rnd( 0.35, 1 ) * R * ( dart ? 0.6 : 1 );
			_v.set( this.pos.x + Math.cos( a ) * d, this.home.y + rnd( - V, V ), this.pos.z - Math.sin( a ) * d );
			const hx = _v.x - this.home.x, hz = _v.z - this.home.z, hd = Math.hypot( hx, hz );
			if ( hd > R ) { const k = R / hd * rnd( 0.3, 0.95 ); _v.x = this.home.x + hx * k; _v.z = this.home.z + hz * k; }
 if ( Math.hypot( _v.x - life.eye.x, _v.y - life.eye.y, _v.z - life.eye.z ) < this.radius * 1.3 + 1 ) continue; // not through the diver
 const c = life.column( _v.x, _v.z, _v.y, this );
 if ( c.hi - c.lo < 0.15 ) continue; // too shallow there for this fish
			_v.y = clamp( this.benthic && Math.random() < 0.6 ? c.lo + rnd( 0, 0.6 ) * this.bodyLen : _v.y, c.lo, c.hi );
			this.goal.copy( _v );
			return;
		}
		this.goal.copy( this.home );
	}
	// one step of swimming
	swim( dt ) {
		const g = this.gait, life = this.life, cruise = this.cruise;
		if ( this.frozen ) {
			// held: way off, level, and the body swims on the spot as in the fishes project's viewer
			this.speed += ( 0 - this.speed ) * damp( 5, dt );
			this.yawRate += ( 0 - this.yawRate ) * damp( 6, dt );
			this.pitch += ( 0 - this.pitch ) * damp( 3, dt );
			this.roll += ( 0 - this.roll ) * damp( 3, dt );
			this.rate += ( 1 - this.rate ) * damp( 3, dt );
			this.ampK += ( 1 - this.ampK ) * damp( 3, dt );
			this.wingK += ( 1 - this.wingK ) * damp( 3, dt );
		} else {
			this.timer -= dt;
			const moving = this.mode === 'cruise' || this.mode === 'dart' || this.mode === 'glide';
			_d.subVectors( this.goal, this.pos );
			const far = _d.length();
 if ( this.timer <= 0 || ( moving && far < Math.max( 0.6 * this.bodyLen, 0.25 ) ) ) { this.choose(); _d.subVectors( this.goal, this.pos ); }
 // the diver is in its way: it veers off (a turn, as fast as it can turn — not a jump)
 const ex = this.pos.x - life.eye.x, ey = this.pos.y - life.eye.y, ez = this.pos.z - life.eye.z, near = Math.hypot( ex, ey, ez ), clear = this.radius * 1.15 + 0.7;
 if ( near < clear && near > 1e-3 && life.focus !== this ) {

 const k = clear * 2.2 / near;
 this.goal.set( this.pos.x + ex * k, this.pos.y + ey * k * 0.4, this.pos.z + ez * k );
 if ( this.mode === 'hover' || this.mode === 'rest' || this.timer < 1.5 ) { this.mode = 'cruise'; this.timer = 2.5; }
 _d.subVectors( this.goal, this.pos );

 }
			// how fast it wants to go
			let want = cruise * g.keep, accel = 1.5, amp = - 1;
			if ( this.mode === 'cruise' ) { want = cruise; accel = 1.2; }
			else if ( this.mode === 'dart' ) { want = this.burst; accel = 3.2; }
			else if ( this.mode === 'glide' ) { want = cruise * Math.max( g.keep, 0.55 ); accel = 0.35; amp = 0.2; }
			this.speed += ( want - this.speed ) * damp( accel, dt );
			const way = clamp( this.speed / Math.max( cruise, 1e-4 ), 0, 1.4 );
			// where it wants to point
			let yawTo = this.hoverYaw, pitchTo = 0;
			if ( _d.lengthSq() > 1e-6 && ( moving || g.keep > 0 ) ) {
				yawTo = Math.atan2( - _d.z, _d.x );
				pitchTo = clamp( Math.asin( clamp( _d.y / Math.max( _d.length(), 1e-4 ), - 1, 1 ) ), - g.pitch, g.pitch ) * clamp( way, 0, 1 );
			}
			const maxTurn = g.turn * this.turnK * ( g.pivot + ( 1 - g.pivot ) * way );
			const turn = clamp( wrapPi( yawTo - this.yaw ) * 2.2, - maxTurn, maxTurn );
			this.yawRate += ( turn - this.yawRate ) * damp( 4, dt );
			this.yaw = wrapPi( this.yaw + this.yawRate * dt );
			this.pitch += ( pitchTo - this.pitch ) * damp( 2.2, dt );
			this.roll += ( clamp( - this.yawRate * g.bank * 0.6 * way, - 0.6, 0.6 ) - this.roll ) * damp( 3, dt );
			// the way made good
			const cp = Math.cos( this.pitch ), px = this.pos.x, pz = this.pos.z;
			this.pos.x += Math.cos( this.yaw ) * cp * this.speed * dt;
			this.pos.z -= Math.sin( this.yaw ) * cp * this.speed * dt;
			this.pos.y += Math.sin( this.pitch ) * this.speed * dt;
			// a resting benthic fish sinks to the bed; a ram ventilator holds its depth by circling its home
			if ( this.mode === 'rest' && this.benthic ) this.pos.y += ( life.column( this.pos.x, this.pos.z, this.pos.y, this ).lo - this.pos.y ) * damp( 0.8, dt );
			// water too shallow for it ahead: it does not go there, and turns for water it knows
			const c = life.column( this.pos.x, this.pos.z, this.pos.y, this );
			if ( c.hi - c.lo < 0.15 ) {
				this.pos.x = px; this.pos.z = pz;
				this.goal.copy( this.safe );
				this.hoverYaw = Math.atan2( - ( this.safe.z - pz ), this.safe.x - px );
				if ( this.mode === 'hover' || this.mode === 'rest' ) { this.mode = 'cruise'; this.timer = 3; }
			} else if ( c.hi - c.lo > this.reach * 2 + 0.3 ) this.safe.copy( this.pos );
			// the tail-beat clock runs as fast as this speed needs: stride lengths per beat
 // (a seahorse has no body wave: its fins and its rocking keep their own time)
 const rate = this.horse ? 1 : clamp( this.speed / ( g.stride * this.bodyLen * this.beat0 ), 0.45, 3 );
			this.rate += ( rate - this.rate ) * damp( 3, dt );
			const eff = amp >= 0 ? amp : clamp( 0.16 + 0.84 * Math.pow( way, 0.7 ), 0.16, 1.3 );
			this.ampK += ( eff - this.ampK ) * damp( 3.5, dt );
			this.wingK += ( ( this.mode === 'glide' ? 0.25 : clamp( 0.3 + 0.7 * way, 0.3, 1.2 ) ) - this.wingK ) * damp( 2.5, dt );
		}
	}
	// under the waves: depth limits, the swell's heave, and never above the water
	settle( dt ) {
		const life = this.life, reach = this.reach;
		const c = life.column( this.pos.x, this.pos.z, this.pos.y, this );
		this.pos.y = c.hi > c.lo ? clamp( this.pos.y, c.lo, c.hi ) : c.hi;
		// the swell heaves the whole water column, less with depth: the fish rides it
		const heave = ( c.surface - c.level ) * Math.exp( - Math.max( 0, c.level - this.pos.y ) / SURGE_DECAY );
		this.surge += ( heave - this.surge ) * damp( 14, dt );
		const bob = this.anim.swim ? Math.sin( this.t * 0.8 ) * 0.03 * this.scale : 0;
		let y = this.pos.y + this.surge + bob;
		// the lowest water over the snout, the middle and the tail: no part of the fish is above it
		const fx = Math.cos( this.yaw ) * this.half.x, fz = - Math.sin( this.yaw ) * this.half.x;
		let top = c.surface;
		top = Math.min( top, life.surfaceAt( this.pos.x + fx, this.pos.z + fz ), life.surfaceAt( this.pos.x - fx, this.pos.z - fz ) );
		const lid = top - reach * 1.08 - 0.06 - 0.03 * this.bodyLen;
		if ( y > lid ) y = lid;
		this.top = top;
		this.holder.position.set( this.pos.x, y, this.pos.z );
		this.holder.quaternion.setFromAxisAngle( Y, this.yaw ).multiply( _qa.setFromAxisAngle( Z, this.pitch ) ).multiply( _qb.setFromAxisAngle( X, this.roll ) );
	}
	// the fishes project's Viewer loop, for this fish
	animate( dt ) {
		const P = this.anim, f = this.build, u = f.uniforms, sp = this.sp;
		const live = P.swim ? lerp( 1, this.rate, 0.5 ) : 1;
		if ( P.swim ) this.t += dt * this.rate;
		this.clock += dt;
		u.uTime.value = this.t;
		u.uClock.value = this.clock;
		// materialising
		if ( this.revealT < 2 ) {
			this.revealT += dt;
			const k = clamp( ( this.revealT - 0.12 ) / 1.3 );
			u.uReveal.value = k >= 1 ? 1 : 1 - Math.pow( 1 - k, 1.8 );
			u.uRevealC.value.copy( this.holder.position );
		}
		let g = 0;
		const strikeAt = ( cyc ) => {
			if ( sp.horse ) return sm( clamp( cyc < 0.11 ? cyc / 0.11 : ( 0.46 - cyc ) / 0.35 ) );
			return sm( clamp( cyc < 0.22 ? cyc / 0.22 : cyc < 0.39 ? 1 : cyc < 1.12 ? 1 - ( cyc - 0.39 ) / 0.73 : 0 ) );
		};
		// it feeds now and then
		if ( P.breathe ) { this.feedT -= dt; if ( this.feedT <= 0 ) { this.feedT = rnd( 18, 55 ); this.strikeT = 0; } }
		if ( this.strikeT < 1.12 ) { this.strikeT += dt; g = Math.max( g, strikeAt( this.strikeT ) ); }
		// two-phase respiration: the buccal pump draws water in through parting lips, ~115 degrees later the opercula expel it
		const strike = g;
		const isShark = sp.skin.kind === 'placoid', isDeep = /Deep sea/.test( sp.group );
		const respHz = isShark ? 0.62 : isDeep ? 0.68 : clamp( 1.18 - Math.log10( Math.max( 0.04, sp.lenM ) / 0.08 ) * 0.24, 0.68, 1.24 );
		this.bt += dt * live;
		const ph = this.bt * TAU * respHz;
		const depthDrift = 0.84 + 0.14 * Math.sin( this.bt * 0.37 ) + 0.05 * Math.sin( this.bt * 0.89 );
		const cycIn = ( ( ( ph / TAU ) % 1 ) + 1 ) % 1;
		const inhale = P.breathe ? ( cycIn < 0.42 ? sm( cycIn / 0.42 ) : 1 - sm( ( cycIn - 0.42 ) / 0.58 ) ) * depthDrift : 0;
		const cycEx = ( ( ( ( ph - 2.02 ) / TAU ) % 1 ) + 1 ) % 1;
		const exhale = P.breathe ? ( cycEx < 0.32 ? sm( cycEx / 0.32 ) : 1 - sm( ( cycEx - 0.32 ) / 0.68 ) ) * depthDrift : 0;
		const breathGape = sp.horse ? 0.08 : sp.mouth.gape < 0.045 ? 0.074 : 0.056;
		g = Math.max( g, inhale * breathGape );
		const flareTarget = strike > 0.22 ? clamp( ( strike - 0.18 ) / 0.65, 0, 1 ) : 0;
		this.flare += ( flareTarget - this.flare ) * Math.min( 1, dt * ( flareTarget > this.flare ? 11 : 5.5 ) );
		u.uBreathIn.value = inhale;
		u.uBreathPhase.value = ph;
		u.uBreath.value = Math.max( exhale, this.flare * ( isShark ? 1.12 : 1.46 ) );
		this.jaw += ( g - this.jaw ) * ( 1 - Math.exp( - dt * 31 ) );
		u.uGape.value = this.jaw * u.uMaxGape.value;
		// the body wave and the wings, as hard as the gait works them
		const body = f.model.bent || ! P.swim ? 0 : f.swim.amp * this.ampK;
		const wing = P.swim && P.fins ? f.wing * this.wingK : 0;
		const ease = 1 - Math.exp( - dt * 12 );
		u.uAmp.value += ( body - u.uAmp.value ) * ease;
		u.uWing.value += ( wing - u.uWing.value ) * ease;
		// articulated fins run on their own clock so they keep sculling while hovering
		if ( P.fins ) this.ft += dt * live;
		u.uFinT.value = this.ft;
		u.uFinAct.value += ( ( P.fins ? 1 : 0 ) - u.uFinAct.value ) * Math.min( 1, dt * 4 );
		// eyes: saccades, converging forward on the prey when striking
		if ( P.eyes ) {
			this.sac -= dt;
			if ( this.sac <= 0 ) {
				this.sac = 0.6 + Math.random() * 2.2;
				const yaw = - 0.3 + Math.random() * 0.8, pitch = ( Math.random() - 0.5 ) * 0.45;
				this.tg = [ yaw, pitch, yaw + ( Math.random() - 0.5 ) * 0.3, pitch + ( Math.random() - 0.5 ) * 0.12 ];
			}
		} else this.tg = [ 0.15, 0, 0.15, 0 ];
		if ( strike > 0.25 ) this.tg = [ 0.45, - 0.06, 0.45, - 0.06 ];
		const kk = 1 - Math.exp( - dt * 18 ), gz = this.gz;
		for ( let i = 0; i < 4; i ++ ) gz[ i ] += ( this.tg[ i ] - gz[ i ] ) * kk;
		// fixational drift + tremor: a living eye is never perfectly still
		const dr = P.eyes ? 1 : 0, c = this.clock;
		const e0 = gz[ 0 ] + dr * ( 0.018 * Math.sin( c * 0.9 ) + 0.004 * Math.sin( c * 31 ) );
		const e1 = gz[ 1 ] + dr * ( 0.018 * Math.sin( c * 1.13 + 1.7 ) + 0.004 * Math.sin( c * 31 + 2.3 ) );
		const e2 = gz[ 2 ] + dr * ( 0.018 * Math.sin( c * 1.36 + 3.4 ) + 0.004 * Math.sin( c * 31 + 4.6 ) );
		const e3 = gz[ 3 ] + dr * ( 0.018 * Math.sin( c * 1.59 + 5.1 ) + 0.004 * Math.sin( c * 31 + 6.9 ) );
		u.uGazeR.value.set( Math.sin( e0 ) * Math.cos( e1 ), Math.sin( e1 ), Math.cos( e0 ) * Math.cos( e1 ) );
		u.uGazeL.value.set( Math.sin( e2 ) * Math.cos( e3 ), Math.sin( e3 ), Math.cos( e2 ) * Math.cos( e3 ) );
		u.uPupil.value += ( ( strike > 0.25 ? 0.55 : 0.12 ) - u.uPupil.value ) * Math.min( 1, dt * 3 );
		if ( f.tick ) f.tick( { ft: this.ft, clock: this.clock, dt, fins: P.fins, eyes: P.eyes, swim: P.swim, gape: this.jaw } );
	}
	// blended parts (fin membranes, corneas) against the water sheets, which are drawn in the same late pass:
	// after them when the eye is under water, before them when it looks down from the air
	setUnder( under ) {
		for ( const [ m, order ] of this.late ) m.renderOrder = order + ( under ? 2000 : - 2000 );
	}
	// the inspection lamp: white light, no water colour and no murk on this fish
	setLamp( on ) {
		if ( this.lamp === on ) return;
		this.lamp = on;
		this.build.group.traverse( ( m ) => {
			if ( ! m.isMesh ) return;
			for ( const x of materialsOf( m ) ) { x.underwaterLighting = on ? 'none' : 'full'; x.setDefine( 'NO_MURK', on ? 1 : 0 ); }
		} );
	}
}
export class FishLife {
	constructor( { scene, camera, water, data, marine = null, engine = null } ) {
		this.scene = scene;
		this.camera = camera;
		this.water = water;
		this.data = data;
		this.marine = marine;
		this.engine = engine;
		this.fishes = [];
		this.families = new Map();
		this.queue = [];
		this.busy = null;
		this.error = null;
		this.focus = null;
		this.view = 'three';
		this.orbit = { th: 0, pol: 1.2, dist: 3, thT: 0, polT: 1.2, distT: 3, pos: new Vector3(), aim: new Vector3(), along: 0 };
 this._under = null;
 this.eye = camera.position; // the fishes keep clear of it
 this._col = { lo: 0, hi: 0, surface: 0, level: 0 };
		this._saved = null;
		this.version = 0;
	}
	// ---------------------------------------------------------------------------------- what can be spawned
	catalogue() { return SPECIES; }
	habitats() { return HABITATS.map( ( h ) => ( { id: h.id, name: h.name, glyph: h.glyph, realm: h.realm } ) ); }
	_changed() {
		this.version ++;
		if ( typeof window !== 'undefined' && window.dispatchEvent ) window.dispatchEvent( new CustomEvent( 'isle:fish' ) );
	}
	// whether fishes can be put here: the eye has to be under water
	canSpawn() {
		if ( ! ( G.cameraUnderwater.value > 0.5 ) ) return 'Dive under water first';
		if ( this.fishes.length + this.queue.reduce( ( n, j ) => n + j.count, 0 ) >= MAX_FISH ) return `The water is full (${ MAX_FISH } fishes) — remove some first`;
		return '';
	}
	// A species of the catalogue (its id), `count` of them together, `size` times life size.
	spawn( id, { count = 1, size = 1 } = {} ) {
		const sp = SPECIES.find( ( s ) => s.id === id );
		if ( ! sp ) return { ok: false, reason: 'No such species' };
		return this._enqueue( { key: 'atlas:' + id, sp, seed: 1, name: sp.name, sci: sp.sci, count, size } );
	}
	// A species nobody has seen: the fishes project's generator, in a habitat (or any), `want` 'horse' for a
	// seahorse / seadragon or 'show' for an ornamental fish (habitat 'ornamental').
	spawnRandom( { habitat = '', count = 1, size = 1, novelty = 0.68, want = '' } = {} ) {
		const why = this.canSpawn();
		if ( why ) return { ok: false, reason: why };
		const hid = habitat || HABITATS[ Math.floor( Math.random() * HABITATS.length ) ].id;
		const seed = Math.floor( Math.random() * 99999 ) + 1;
		let found;
		try { found = discover( hid, seed, novelty, want ? { want } : {} ); } catch ( e ) { console.error( e ); return { ok: false, reason: 'The generator failed for this seed — try again' }; }
		const f = found.fish;
		return this._enqueue( { key: `gen:${ hid }:${ seed }:${ want }`, sp: f.species, seed: f.seed, name: f.common || f.species.name, sci: f.latin || f.species.sci, count, size, tier: found.label, habitat: hid, genSeed: seed } );
	}
	_enqueue( job ) {
		const why = this.canSpawn();
		if ( why ) return { ok: false, reason: why };
		job.count = clamp( Math.round( job.count ), 1, MAX_FISH - this.fishes.length );
		job.size = clamp( job.size, 0.1, 40 );
		job.wait = 2; // frames: the page shows that it is growing before the build takes the thread
		this.queue.push( job );
		this.busy = job.name;
		this._changed();
		return { ok: true, name: job.name, sci: job.sci, tier: job.tier || '', habitat: job.habitat || '', seed: job.genSeed || 0 };
	}
	// one waiting build a frame
	_pump() {
		const job = this.queue[ 0 ];
		if ( ! job || -- job.wait > 0 ) return;
		this.queue.shift();
		try {
			this._grow( job );
			this.error = null;
		} catch ( e ) {
			console.error( 'FishLife: could not build', job.name, e );
			this.error = `Could not grow ${ job.name }`;
		}
		this.busy = this.queue.length ? this.queue[ 0 ].name : null;
		this._changed();
	}
	// the shared build of a species: geometry and textures are made once and worn by every individual
	_family( job ) {
		let fam = this.families.get( job.key );
		if ( fam ) return fam;
		const build = buildFish( job.sp, job.seed );
		const box = new Box3().setFromObject( build.group ); // before the buffers are packed
		finalizeFish( build.group );
		fam = { key: job.key, build, box, refs: 0, owned: false, sole: !! build.tick };
		if ( ! fam.sole ) this.families.set( job.key, fam ); // a seahorse articulates itself: each is its own build
		return fam;
	}
	// another individual of a family: its own animation state and materials, the family's geometry and textures
	_individual( fam ) {
		if ( ! fam.owned ) { fam.owned = true; return fam.build; }
		const src = fam.build, u = cloneFishUniforms( src.uniforms ), made = new Map(), group = new Group();
		const copy = ( m ) => { if ( ! m.fishFu ) return m; let c = made.get( m ); if ( ! c ) made.set( m, c = cloneFishMaterial( m, u ) ); return c; };
		group.quaternion.copy( src.group.quaternion );
		for ( const ch of src.group.children ) {
			if ( ! ch.isMesh ) continue;
			const mesh = new Mesh( ch.geometry, Array.isArray( ch.material ) ? ch.material.map( copy ) : copy( ch.material ) );
			mesh.name = ch.name; mesh.renderOrder = ch.renderOrder; mesh.frustumCulled = false; mesh.castShadow = false;
			mesh.position.copy( ch.position ); mesh.quaternion.copy( ch.quaternion ); mesh.scale.copy( ch.scale );
			mesh.layers.mask = ch.layers.mask;
			group.add( mesh );
		}
		return { ...src, group, uniforms: u, clone: true, dispose: () => { for ( const c of made.values() ) this._drop( c ); } };
	}
	_grow( job ) {
		const cam = this.camera, n = job.count;
		// in front of the eye, side on
		lookDir( cam, _v );
		const fx = _v.x, fz = _v.z, fl = Math.hypot( fx, fz ) || 1, ax = fx / fl, az = fz / fl, rx = - az, rz = ax;
		for ( let i = 0; i < n; i ++ ) {
			const fam = job.sp.horse && i > 0 ? this._family( { ...job, key: job.key + '#' + i, seed: job.seed + i } ) : this._family( job );
			fam.refs ++;
			const fish = new Fish( this, fam, this._individual( fam ), { name: job.name, sci: job.sci, size: job.size * ( n > 1 ? rnd( 0.86, 1.08 ) : 1 ) } );
			const ahead = clamp( fish.radius * 3.2 + 1.0, 1.3, 16 ) + ( n > 1 ? rnd( - 0.3, 0.6 ) * fish.radius : 0 );
			const gap = clamp( fish.radius * 2.2, 0.25, 6 ), side = ( i - ( n - 1 ) / 2 ) * gap;
			_v.set( cam.position.x + ax * ahead + rx * side, cam.position.y - 0.15 - fish.half.y + ( n > 1 ? rnd( - 0.5, 0.5 ) * gap : 0 ), cam.position.z + az * ahead + rz * side );
			const c = this.column( _v.x, _v.z, _v.y, fish );
