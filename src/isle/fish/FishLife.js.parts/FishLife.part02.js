			_v.y = c.hi > c.lo ? clamp( _v.y, c.lo, c.hi ) : c.hi;
			fish.place( _v, Math.atan2( - rz, rx ) + rnd( - 0.25, 0.25 ) ); // side on to the eye
			fish.setUnder( this._under !== false );
			fish.settle( 0.016 );
			this.scene.add( fish.holder );
			this.fishes.push( fish );
		}
	}
	// ---------------------------------------------------------------------------------- the water over and under a place
	surfaceAt( x, z ) { return this.water.surfaceAt( x, z, _S ).height; }
	// The water column a fish can use at ( x, z ): its middle may be between lo and hi (still water), under
	// `surface` (the wave there now). y: about where the fish is (the kelp world's rock can overhang).
	column( x, z, y, fish ) {
		const s = this.water.surfaceAt( x, z, _S ), out = this._col;
		let floor = s.level - s.depth;
		const m = this.marine;
		if ( m && m.floorHeightAt ) { const h = m.floorHeightAt( x, z, y + 0.5 ); if ( Number.isFinite( h ) && h > floor ) floor = h; }
		const reach = fish ? fish.reach : 0.1;
		out.surface = s.height;
		out.level = s.level;
		out.lo = floor + reach * 1.05 + 0.05;
		out.hi = s.level - reach * 1.08 - 0.18;
		return out;
	}
 homeRadius( fish ) { return clamp( 3.2 * fish.bodyLen + 1.6, 2.2, 14 ); }
	// ---------------------------------------------------------------------------------- each frame
	// Before the cameras: the fishes swim, then the eye (the diver's, or the inspection camera) sees them where they are.
	update( dt, camera ) {
		dt = Math.min( dt, 0.05 );
		this._pump();
		flushFishTextures();
		const under = G.cameraUnderwater.value > 0.5;
		if ( under !== this._under ) { this._under = under; for ( const f of this.fishes ) f.setUnder( under ); }
		if ( ! this.fishes.length ) return;
		const cam = camera.position;
		lookDir( camera, _v );
		const fl = Math.hypot( _v.x, _v.z ) || 1, ax = _v.x / fl, az = _v.z / fl;
		for ( const f of this.fishes ) {
			// the diver has swum on: the fish's home water comes along, and the fish swims after it
			if ( ! f.frozen && this.focus !== f ) {
				const hx = cam.x + ax * 5 - f.home.x, hz = cam.z + az * 5 - f.home.z, hd = Math.hypot( hx, hz );
				if ( hd > 70 ) {
					// left far behind (a quick travel): it turns up in front of the diver again
					_d.set( cam.x + ax * ( f.radius * 3.2 + 1.5 ), cam.y - 0.3, cam.z + az * ( f.radius * 3.2 + 1.5 ) );
					const c = this.column( _d.x, _d.z, _d.y, f );
					if ( c.hi - c.lo > 0.15 ) { _d.y = clamp( _d.y, c.lo, c.hi ); f.place( _d, f.yaw ); f.revealT = 0; f.build.uniforms.uReveal.value = 0; }
				} else if ( hd > FOLLOW_AT + this.homeRadius( f ) * 0.5 ) {
					const step = Math.min( hd, 3 * dt ) / hd, nx = f.home.x + hx * step, nz = f.home.z + hz * step;
					const c = this.column( nx, nz, f.home.y, f );
					if ( c.hi - c.lo > 0.15 ) {
						f.home.x = nx; f.home.z = nz;
						f.home.y = clamp( f.home.y + clamp( cam.y - 0.3 - f.home.y, - dt, dt ), c.lo, c.hi );
						if ( Math.hypot( f.goal.x - nx, f.goal.z - nz ) > this.homeRadius( f ) * 1.5 && f.mode !== 'dart' ) { f.mode = 'cruise'; f.timer = 6; f.goal.copy( f.home ); }
					}
				}
			}
			f.swim( dt );
			f.settle( dt );
			f.animate( dt );
			// out in the murk it is not drawn
			const far = Math.hypot( f.holder.position.x - cam.x, f.holder.position.y - cam.y, f.holder.position.z - cam.z );
			f.holder.visible = far < MURK_END + f.radius + 4;
		}
	}
	// the world's origin moved (islands-main maybeShift)
	shift( dx, dz ) {
		for ( const f of this.fishes ) for ( const v of [ f.pos, f.home, f.goal, f.safe, f.holder.position ] ) { v.x -= dx; v.z -= dz; }
		this.orbit.pos.x -= dx; this.orbit.pos.z -= dz;
		this.orbit.aim.x -= dx; this.orbit.aim.z -= dz;
	}
	// ---------------------------------------------------------------------------------- the fishes in the water
	list() {
		const cam = this.camera.position;
		return this.fishes.map( ( f ) => ( {
			uid: f.uid, name: f.name, sci: f.sci, id: f.sp.id, lenM: f.lenM, frozen: f.frozen,
			doing: f.frozen ? MODE_LABEL.held : MODE_LABEL[ f.mode ],
			swim: f.sp.swim ? f.sp.swim.mode : '',
			away: Math.hypot( f.holder.position.x - cam.x, f.holder.position.y - cam.y, f.holder.position.z - cam.z ),
		} ) );
	}
	state() {
		const f = this.focus;
		return {
 version: this.version, busy: this.busy, error: this.error, max: MAX_FISH, count: this.fishes.length,
 frozen: this.fishes.length > 0 && this.fishes.every( ( x ) => x.frozen ),
			inspect: f ? { uid: f.uid, name: f.name, sci: f.sci, lenM: f.lenM, view: this.view, motion: f.anim.swim, lamp: f.lamp, swim: f.sp.swim ? f.sp.swim.mode : '' } : null,
		};
	}
	_get( uid ) { return this.fishes.find( ( f ) => f.uid === uid ) || null; }
	// hold a fish where it is (or let it go); uid 'all' for every fish
	freeze( uid, on ) {
		for ( const f of uid === 'all' ? this.fishes : [ this._get( uid ) ] ) {
			if ( ! f || ( ! on && this.focus === f ) ) continue;
			f.frozen = !! on;
			if ( ! on ) { f.timer = 0; f.home.copy( f.pos ); f.anim.swim = f.anim.fins = f.anim.eyes = f.anim.breathe = true; }
		}
		this._changed();
	}
	remove( uid ) {
		const f = this._get( uid );
		if ( ! f ) return;
		if ( this.focus === f ) this.inspect( null );
		this.fishes.splice( this.fishes.indexOf( f ), 1 );
		this.scene.remove( f.holder );
		const fam = f.family;
		if ( f.build.clone ) f.build.dispose();
		if ( -- fam.refs <= 0 ) {
			this.families.delete( fam.key );
			fam.build.group.traverse( ( m ) => { if ( m.isMesh ) for ( const x of materialsOf( m ) ) this._forget( x ); } );
			try { fam.build.dispose(); } catch ( e ) { console.warn( e ); }
		}
		this._changed();
	}
	clear() {
		for ( const f of this.fishes.slice() ) this.remove( f.uid );
		this.queue.length = 0;
		this.busy = null;
		this._changed();
	}
	// bring every free fish back in front of the eye
	gather() {
		const cam = this.camera;
		lookDir( cam, _v );
		const fl = Math.hypot( _v.x, _v.z ) || 1, ax = _v.x / fl, az = _v.z / fl;
		for ( const f of this.fishes ) {
			if ( f.frozen ) continue;
			_d.set( cam.position.x + ax * ( f.radius * 3.2 + 2 ), cam.position.y - 0.3, cam.position.z + az * ( f.radius * 3.2 + 2 ) );
			const c = this.column( _d.x, _d.z, _d.y, f );
			if ( c.hi - c.lo < 0.15 ) continue;
			_d.y = clamp( _d.y, c.lo, c.hi );
			f.home.copy( _d ); f.goal.copy( _d );
			f.mode = 'dart'; f.timer = 4;
		}
	}
	_drop( material ) {
		this._forget( material );
		material.dispose();
	}
	// a material that is gone leaves no pipelines behind in the renderer's cache
	_forget( material ) {
		const mr = this.engine && this.engine.meshRenderer;
		if ( ! mr || ! mr.pipelines ) return;
		const head = material.id + '.';
		for ( const k of mr.pipelines.keys() ) if ( k.startsWith( head ) ) mr.pipelines.delete( k );
	}
	// ---------------------------------------------------------------------------------- a closer look
	get inspecting() { return !! this.focus; }
 // the fish the eye is looking at: the one nearest the middle of the view (nearer fishes first when it is close)
 nearest() {

 const cam = this.camera;
 lookDir( cam, _v );
 let best = null, score = Infinity;
 for ( const f of this.fishes ) {

 _d.subVectors( f.holder.position, cam.position );
 const d = _d.length() || 1e-3, off = Math.acos( clamp( _d.dot( _v ) / d, - 1, 1 ) );
 const s = off * 12 + d / Math.max( f.radius, 0.05 ) * 0.15;
 if ( s < score ) { score = s; best = f; }

 }

 return best ? best.uid : null;

 }

 // Hold a fish and look at it closely (null: back to the diver's eye).
	inspect( uid ) {
		const cam = this.camera, was = this.focus;
		if ( was ) {
			was.setLamp( false );
			was.anim.swim = was.anim.fins = was.anim.eyes = was.anim.breathe = true;
			was.frozen = was.heldBefore;
		}
		const f = uid === null ? null : this._get( uid );
		this.focus = f;
		if ( f ) {
			if ( ! was ) this._saved = { fov: cam.fov, near: cam.near };
			f.heldBefore = f.frozen;
			f.frozen = true;
			this.orbit.pos.copy( cam.position );
			this.setView( 'three', true );
			if ( typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock ) document.exitPointerLock();
		} else if ( was && this._saved ) {
			cam.fov = this._saved.fov; cam.near = this._saved.near;
			cam.updateProjectionMatrix();
			this._saved = null;
			if ( this.engine && this.engine.resize ) this.engine.resize();
		}
		this._changed();
	}
	// one of the fishes project's views: side, three, front, portrait, gills, tail, top, below
	setView( name, first = false ) {
		const f = this.focus, v = VIEWS[ name ];
		if ( ! f || ! v ) return;
		this.view = name;
		const o = this.orbit, cam = this.camera;
		// its direction is in the fish's frame; the camera orbits in the world's
		_d.set( v[ 0 ][ 0 ], v[ 0 ][ 1 ], v[ 0 ][ 2 ] ).normalize().applyQuaternion( f.holder.quaternion );
		o.thT = Math.atan2( _d.x, _d.z );
		o.polT = Math.acos( clamp( _d.y, - 1, 1 ) );
		const aspect = cam.aspect || 1.6;
		o.distT = f.radius / Math.tan( VIEW_FOV * Math.PI / 360 ) * v[ 1 ] * 1.06 / Math.min( 1, aspect * 0.92 );
		o.along = v[ 2 ];
 o.th = o.thT - wrapPi( o.thT - o.th ); // turn the short way round
		if ( first ) {
			// from where the diver's eye is now
			_v.subVectors( cam.position, f.holder.position );
			const d = _v.length() || 1;
			o.dist = d; o.th = Math.atan2( _v.x, _v.z ); o.pol = Math.acos( clamp( _v.y / d, - 1, 1 ) );
			o.th = o.thT - wrapPi( o.thT - o.th );
			o.aim.copy( f.holder.position );
		}
		this._changed();
	}
	// drag: turn the camera round the fish (pixels);  dolly: closer ( k < 1 ) or farther
	orbitBy( dx, dy ) {
		const o = this.orbit, h = ( typeof window !== 'undefined' && window.innerHeight ) || 800;
		o.thT -= dx * TAU / h;
		o.polT = clamp( o.polT - dy * TAU / h, 0.03, Math.PI - 0.03 );
	}
	dolly( k ) {
		const f = this.focus;
		if ( f ) this.orbit.distT = clamp( this.orbit.distT * k, f.radius * 0.13, f.radius * 13 );
	}
	// swimming, fins, eyes and breathing, on or off together (a still specimen)
	setMotion( on ) {
		const f = this.focus;
		if ( ! f ) return;
		f.anim.swim = f.anim.fins = f.anim.eyes = f.anim.breathe = !! on;
		this._changed();
	}
	setLamp( on ) {
		if ( this.focus ) this.focus.setLamp( !! on );
		this._changed();
	}
	// a feeding strike, now
	strike() {
		if ( this.focus ) this.focus.strikeT = 0;
	}
	// The inspection camera, in place of the diver's eye: orbits the held fish, stays under the waves and off the bed.
	driveCamera( dt, camera ) {
		const f = this.focus, o = this.orbit;
		if ( ! f ) return;
		const k = damp( 9, dt );
		o.th += ( o.thT - o.th ) * k;
		o.pol += ( o.polT - o.pol ) * k;
		o.dist += ( o.distT - o.dist ) * damp( 7, dt );
		// what it looks at: the middle, or along the body toward the snout / the tail
		_d.set( f.half.x * o.along, 0, 0 ).applyQuaternion( f.holder.quaternion ).add( f.holder.position );
		o.aim.lerp( _d, damp( 10, dt ) );
		const sp = Math.sin( o.pol );
		_v.set( o.aim.x + sp * Math.sin( o.th ) * o.dist, o.aim.y + Math.cos( o.pol ) * o.dist, o.aim.z + sp * Math.cos( o.th ) * o.dist );
		const s = this.water.surfaceAt( _v.x, _v.z, _S ), near = clamp( o.dist * 0.08, 0.004, 0.1 );
		let floor = s.level - s.depth;
		if ( this.marine && this.marine.floorHeightAt ) { const h = this.marine.floorHeightAt( _v.x, _v.z, _v.y + 0.5 ); if ( Number.isFinite( h ) && h > floor ) floor = h; }
		_v.y = Math.max( Math.min( _v.y, s.height - 0.14 - near * 2 ), Math.min( floor + 0.12, s.height - 0.2 ) );
		o.pos.copy( _v );
		camera.position.copy( o.pos );
		camera.lookAt( o.aim.x, o.aim.y, o.aim.z );
		if ( camera.fov !== VIEW_FOV || Math.abs( camera.near - near ) > near * 0.2 ) {
			camera.fov = VIEW_FOV; camera.near = near;
			camera.updateProjectionMatrix();
		}
	}
}
