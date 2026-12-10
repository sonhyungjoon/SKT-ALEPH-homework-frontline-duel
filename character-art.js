/* Original full-body art, packed once. The silhouettes live in the depth-tested 3D world. */
var CHARACTER_ART={}; /* CHARACTER_ART_PLACEHOLDER */
function artGeometry(key){var info=CHARACTER_ART.frames&&CHARACTER_ART.frames[key];if(!info)return actor(key);var out=[],w=info.aspect*info.height,h=info.height;
 function vertex(x,y){out.push((x-.5)*w,y*h,0,0,0,1,x,1-y,0,1)}
 // A small deformation grid gives upper-body motion without regenerating vertices.
 for(var j=0;j<8;j++)for(var i=0;i<4;i++){var a=i/4,b=(i+1)/4,c=j/8,d=(j+1)/8;vertex(a,c);vertex(b,c);vertex(b,d);vertex(a,c);vertex(b,d);vertex(a,d)}return new Float32Array(out)}
function artMatrix(x,y,z,yaw,elevation){elevation=elevation===undefined?PI*.30:elevation;var sy=Math.sin(yaw),cy=Math.cos(yaw),se=Math.sin(elevation),ce=Math.cos(elevation);return new Float32Array([cy,0,-sy,0,-sy*se,ce,-cy*se,0,sy*ce,se,cy*ce,0,x,y,z,1])}
