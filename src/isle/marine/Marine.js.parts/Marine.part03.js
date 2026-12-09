		const startY = min( cny - 2, max( 1, ( ( ly - bY - OY_REL ) / vs2 ) | 0 ) );
		let prev = sampleY( min( cny - 1, startY + 1 ) );
		for ( let iy = startY; iy >= 1; iy -- ) {
			const cur = sampleY( iy );
			if ( prev <= 0 && cur > 0 ) {
				const t = cur / max( cur - prev, 1e-4 );
				return bY + OY_REL + ( iy + t ) * vs2;
			}
			prev = cur;
		}
		return bY;

	}

	floorHeightAt( lx, lz, maxY = 1e6 ) {

		if ( ! this.ownsFloorAt( lx, lz ) ) return - Infinity;
		return this.surfaceBelow( lx, maxY, lz );

	}

	resolveSwim( pos, vel, radius = 0.48 ) {

		if ( pos.y > - 1.4 || ! this.ownsFloorAt( pos.x, pos.z ) ) return;
		for ( let k = 0; k < 3; k ++ ) {
			CS[ 0 ] = this.sampleWorldSD( pos.x, pos.y, pos.z );
			const s = CS[ 0 ] + radius;
			if ( s <= 0 ) break;
			for ( let j = 1; j < 7; j ++ ) {
				CS[ j ] = this.sampleWorldSD( pos.x + CE[ j * 3 ], pos.y + CE[ j * 3 + 1 ], pos.z + CE[ j * 3 + 2 ] );
			}
			let gx = CS[ 1 ] - CS[ 2 ], gy = CS[ 3 ] - CS[ 4 ], gz = CS[ 5 ] - CS[ 6 ];
			const l = sqrt( gx * gx + gy * gy + gz * gz );
			if ( l < 0.075 ) break;
			gx /= l; gy /= l; gz /= l;
			pos.x -= gx * s; pos.y -= gy * s; pos.z -= gz * s;
			const vn = vel.x * gx + vel.y * gy + vel.z * gz;
			if ( vn > 0 ) { vel.x -= gx * vn; vel.y -= gy * vn; vel.z -= gz * vn; }
		}

	}

}
