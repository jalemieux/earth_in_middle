/** Terrain textures contain display-referred satellite colours baked from the DEM.
 * Local lighting fades in as the ground occupies more of the frame. */
const atmosphere = /* glsl */`
uniform sampler2D detailTex;
uniform vec3 sun;
uniform vec3 haze;
uniform float day;
uniform float time;
uniform float clouds;
uniform float air;
uniform float span;
uniform float lightWarmth;
uniform float cinder;
float grain(vec2 p) { return texture2D(detailTex, p).r; }
float fbm(vec2 p) { return texture2D(detailTex, p).g; }
vec3 daylight(vec3 c) {
  vec3 moonlight = vec3(0.18,0.27,0.39);
  return c*mix(moonlight,vec3(1.0,0.987,0.975),day)*mix(vec3(1.),vec3(1.17,.87,.66),lightWarmth);
}
float vapour(vec2 p) {
  return smoothstep(.51,.83,fbm(p)*.7+fbm(p*2.86)*.3);
}
vec3 fogged(vec3 c,float d,vec3 ray) {
  float mist = 1.-exp(-pow(max(0.,d*air),1.66));
  vec3 fogColor = haze + vec3(.14,.115,.088)*pow(max(0.,dot(sun,ray)),8.)*day;
  return mix(c,fogColor,mist*.995);
}
`
export const skyVS=/* glsl */`
varying vec3 dir;
void main(){
  dir=position;
  vec4 v=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=v.xyww;
}`
export const skyFS=atmosphere+/* glsl */`
varying vec3 dir;
void main(){
  vec3 d=normalize(dir);
  float glow=clamp(dot(sun,d),0.,1.);
  vec3 top=mix(vec3(.014,.022,.075),vec3(.165,.389,.595),day);
  vec3 c=mix(haze,top,pow(smoothstep(-.016,.7,d.y),.48));
  vec2 uv=d.xz/(.035+max(0.,d.y))*.083+cameraPosition.xz*.004;
  float cirrus=fbm(uv*vec2(.27,.61)+.85);
  float cloud=vapour(uv+time*.00031);
  float shadow=vapour(uv+time*.00031-sun.xz*.013);
  c=mix(c,daylight(vec3(.95,.955,.98)-vec3(.26,.235,.20)*shadow),
        (cloud*.97+smoothstep(.48,.85,cirrus)*.32)*clouds*smoothstep(0.,.12,d.y));
  c+=vec3(1.,.78,.52)*(.2*pow(glow,13.)+.5*pow(glow,350.)+1.2*smoothstep(.99977,.99995,glow))*day;
  if(cinder>.001){
    float smoke=fbm(uv*1.43-vec2(time*.00073,time*.00026));
    float eddy=fbm(uv*3.66+smoke*.48);
    float cloudlight=clamp(.92*smoke+.78*eddy-.46,.06,.84);
    float rim=exp(-max(0.,d.y)*5.)*(.77+.66*smoke);
    vec3 murk=mix(vec3(.047,.051,.071),vec3(.38,.322,.288),cloudlight);
    murk=mix(murk,haze,rim)+vec3(.21,.06,.008)*rim*eddy+.44*pow(glow,97.);
    c=mix(c,murk*(.33+.67*day),cinder*clouds);
  }
  float star=step(.9985,grain(floor(d.xz/max(.1,d.y)*500.)/512.));
  c+=vec3(star*(1.-day)*smoothstep(.04,.32,d.y));
  gl_FragColor=vec4(c,1.);
}`
export const terrainVS=/* glsl */`
varying vec3 slopeN;
varying float coast;
varying vec3 world;
varying vec3 eyeVec;
varying float rawM;
attribute float meters;
attribute float shore;
void main(){
  slopeN=normalize(normal);
  coast=shore;
  world=(modelMatrix*vec4(position,1.)).xyz;
  vec4 view=modelViewMatrix*vec4(position,1.);
  eyeVec=vec3(view.xyz*mat3(viewMatrix));
  rawM=meters;
  gl_Position=projectionMatrix*view;
}`
export const terrainFS=atmosphere+/* glsl */`
uniform sampler2D atlas;
uniform sampler2D portMap;
uniform mat4 portView;
uniform float portLevel;
uniform float portAmount;
uniform sampler2D climate;
uniform float extent;
uniform int mapStyle;
uniform float contour;
uniform sampler2D landUse;
uniform sampler2D routes;
uniform vec4 networkRect;
uniform vec4 localEye;
uniform sampler2D grassMap;
uniform sampler2D grassNorm;
uniform sampler2D rockMap;
uniform sampler2D rockNorm;
uniform sampler2D boulderMap;
uniform sampler2D snowMap;
uniform sampler2D pathMap;
uniform sampler2D stoneMap;
uniform highp sampler2DShadow sunDepth;
uniform mat4 sunSpace;
uniform float shadeActive;
uniform float cropSpan;
uniform float paved;
uniform vec3 localLayers;
uniform vec4 site;
uniform vec3 rockGrass;
varying vec3 slopeN;
varying float coast;
varying vec3 world;
varying vec3 eyeVec;
varying float rawM;
vec3 heightTint(float h){
  vec3 c=mix(vec3(.13,.33,.26), vec3(.69,.70,.37),smoothstep(0.,510.,h));
  c=mix(c,vec3(.78,.51,.30),smoothstep(470.,1400.,h));
  c=mix(c,vec3(.47,.32,.26),smoothstep(1400.,2650.,h));
  return mix(c,vec3(.95,.96,.97),smoothstep(2600.,4000.,h));
}
vec3 biomeTint(vec4 env, float h){
  vec3 c=mix(vec3(.82,.65,.44),vec3(.54,.64,.35),smoothstep(.2,.65,env.g));
  c=mix(c,vec3(.086,.31,.229),smoothstep(.18,.61,env.r));
  c=mix(c,vec3(.52,.61,.60),1.-smoothstep(.35,.48,env.b));
  c=mix(c,vec3(.52,.46,.434),smoothstep(1300.,2200.,h));
  if(env.a>.67) c=vec3(.22,.49,.48);
  else if(env.a>.26) c=vec3(.33,.283,.299);
  return mix(c,vec3(.91,.926,.95),max(1.-smoothstep(.32,.41,env.b),smoothstep(2340.,3020.,h)));
}
void main(){
  vec3 ray=normalize(eyeVec);
  float d=length(eyeVec);
  vec2 g=world.xz;
  vec2 uv=g/extent;
  vec2 outside=max(abs(uv-.5)-.5,0.);
  float over=length(outside);
  float high=smoothstep(10.,205.,span);
  vec3 N=normalize(slopeN);
  vec3 base=texture2D(atlas,uv).rgb;
  vec3 color=base;
  vec4 env=texture2D(climate,uv);
  float ambient=0.76+.29*max(0.,dot(sun,N));
  float distKm=max(.001,d);
  float ns=fbm(g*.0018);
  float shade=mix(.91,1.03,ns)+.033;
  float near=1.-smoothstep(.08,7.,distKm);
  float localRegion=1.-smoothstep(6.,168.,distKm);
  float lit=max(0.,dot(sun,normalize(N*vec3(3.,1.,3.))));
  float terrainLight=.63+.57*lit;
  float reflective=0.;
  if(coast<=0.) {
    reflective=1.;
    float rip=fbm(g*vec2(.88,4.31)+time*vec2(.009,.011));
    float detail=fbm(g*vec2(4.46,18.2)+time*vec2(.009,-.016));
    float wave=fbm(g*.09+time*.0009)*.55+rip*.32+detail*.13;
    float glint=smoothstep(.52,.77,wave);
    vec2 m=eyeVec.xz*1000.+localEye.xy;
    vec2 chop=m*vec2(.031,.113);
    float swash=fbm(chop+vec2(.032,-.025)*time)*.67+fbm(m*vec2(.101,.42)+vec2(.014,.016)*time)*.33;
    float fresnel=pow(1.-clamp(-ray.y+(swash-.5)*.29,0.,1.),3.25);
    vec3 ocean=mix(vec3(.034,.175,.24),vec3(.123,.42,.425),smoothstep(-100.,0.,rawM));
    ocean=mix(ocean,vec3(.045,.246,.295),.46+.27*wave);
    ocean+=.071*glint*vec3(.8,1.,1.);
    ocean+=(swash-.53)*vec3(.105,.16,.158);
    vec3 ref=reflect(ray,normalize(vec3(.13*(rip-.48),1.,.37*(swash-.5))));
    float gleam=pow(clamp(dot(ref,sun),0.,1.),117.);
    ocean+=vec3(1.,.9,.72)*gleam;
    ocean=mix(ocean,vec3(.67,.82,.88),fresnel*.66);
    color=mix(base,ocean,1.-smoothstep(5.,75.,distKm));
    color+=vec3(.057,.075,.067)*(fbm(g*.0043)-.45);
    color+=vec3(.14,.205,.21)*smoothstep(-5.,0.,coast)*(1.-high)*glint;
    color+=vec3(.3,.35,.36)*smoothstep(-.53,-.02,coast)*smoothstep(.36,.81,swash)*(1.-high);
    if(mapStyle!=0) color=mix(vec3(.044,.16,.22),vec3(.23,.48,.58),smoothstep(-900.,0.,rawM));
  } else {
    float n=fbm(g*.034)*.55+fbm(g*.117)*.45;
    float g0=fbm(g*.68);
    float localNoise=fbm(g*4.05);
    float tiling=fbm(g*18.3);
    float slope=1.-max(0.,N.y);
    float trees=smoothstep(.1,.81,env.r);
    float exposure=clamp(.3+(.6*g0)+.28*(n-.5),0.,1.);
    vec3 grass=mix(vec3(.31,.425,.171),vec3(.697,.636,.353),exposure);
    grass=mix(grass,vec3(.263,.398,.173),smoothstep(.5,.86,env.g)*.92);
    grass=mix(grass,vec3(.22,.33,.178),trees*.59);
    grass=mix(grass,vec3(.716,.555,.348),1.-smoothstep(.22,.5,env.g));
    float influence=smoothstep(0.,.82,1.-length(g-site.xy)/max(.001,site.z));
    grass=mix(grass,rockGrass,influence*site.w);
    vec3 rock=mix(vec3(.29,.278,.269),vec3(.608,.552,.461),n);
    grass=mix(grass,rock*vec3(.699,.634,.584),cinder);
    float mountain=smoothstep(1200.,2030.,rawM+n*360.);
    vec3 closeColor=mix(grass,rock,max(mountain,smoothstep(.022,.18,slope+.07*(g0-.5))));
    float snow=smoothstep(2130.,2810.,rawM+g0*370.+(2270.-g.y)*.7-slope*1850.);
    snow=max(snow,1.-smoothstep(.33,.381,env.b));
    closeColor=mix(closeColor,vec3(.89,.91,.93),snow);
    if(env.a>.25 && env.a<.63) closeColor=mix(closeColor,rock*vec3(.61,.55,.535),.93);
    float grit=grain(g*1.3);
    float textureNoise=(g0-.5)*.15+(localNoise-.5)*.19+(tiling-.5)*.13+(grit-.5)*.064;
    float small=(fbm(g*33.56)-.5)*.23+(grain(g*15.)-.5)*.095;
    closeColor += textureNoise+small*(1.-smoothstep(.02,.24,d));
    vec2 xm=eyeVec.xz*1000.+localEye.xy;
    vec2 district=eyeVec.xz+localEye.zw;
    vec2 routeCoord=(eyeVec.xz+networkRect.xy)*networkRect.w;
    float bound=max(abs(routeCoord.x),abs(routeCoord.y));
    vec4 network=texture2D(routes,clamp(routeCoord+.5,0.,1.));
    vec3 lines=network.rgb;
    if(network.a<.964&&span<32.) {
      float crop=floor((1.-network.a)*7.+.5);
      vec3 soil=crop<1.5?vec3(.388,.477,.159):crop<2.5?vec3(.313,.434,.147):
        crop<3.5?vec3(.492,.53,.217):crop<4.5?vec3(.463,.362,.215):
        crop<5.5?vec3(.691,.552,.211):vec3(.773,.657,.322);
      float strength=smoothstep(.03,.13,1.-network.a)*(1.-smoothstep(.36,.498,bound))*
        (1.-smoothstep(13.,32.,span))*(1.-smoothstep(.08,.45,slope));
      float row=sin((xm.x-.193*xm.y)*3.1415926)*.035*(1.-smoothstep(.1,1.2,d));
      closeColor=mix(closeColor,soil+textureNoise*.69+row,strength*.76);
    }
    lines*=(1.-smoothstep(.39,.49,bound))*(1.-smoothstep(7.,28.,span));
    float road=lines.r*mix(1.,smoothstep(.14,.53,length(district)),min(1.,site.z));
    if(d<3.8) {
      float fade=1.-smoothstep(.5,3.8,d);
      // Camera-relative coordinates preserve centimetre detail a continent away from the origin.

      vec2 districtUv=.5+district/cropSpan;
      vec3 paint=texture2D(landUse,clamp(districtUv,0.,1.)).rgb;
      paint*=localLayers*step(max(abs(districtUv.x-.5),abs(districtUv.y-.5)),.499);
      vec2 u=xm*.25;
      vec3 grassTex=texture2D(grassMap,u).rgb*vec3(2.32,2.65,4.12);
      vec3 variation=texture2D(boulderMap,xm*.015625).rgb*vec3(3.17,3.25,6.);
      vec3 rockTex=texture2D(rockMap,xm*.0625).rgb;
      vec3 stoneNormal=texture2D(rockNorm,xm*.0625).rgb;
      float rockMix=max(.78*cinder,max(mountain*(1.-snow),smoothstep(.019,.18,slope)));
      // A vertical rock face has very little projected area on a horizontal
      // texture. Sample all three planes to keep the strata sharp on a cliff.
      if(slope>.026) {
        vec3 m=vec3(xm.x,world.y*1000.,xm.y);
        vec3 w=pow(abs(N),vec3(3.6));
        w/=dot(w,vec3(1.));
        vec2 east=m.zy*.0625;
        vec2 south=m.xy*.0625;
        vec3 sideA=texture2D(rockMap,east).rgb;
        vec3 sideB=texture2D(rockMap,south).rgb;
        vec3 weather=texture2D(boulderMap,(east+south)*.157).rgb;
        rockTex=rockTex*w.y+sideA*w.x+sideB*w.z;
        stoneNormal=stoneNormal*w.y+texture2D(rockNorm,east).rgb*w.x+texture2D(rockNorm,south).rgb*w.z;
        float seams=fbm(m.xy*.013+vec2(m.z*.005,m.x*.0007));
        rockTex*=.60+weather.g*.84+seams*.39;
        float strat=fbm(vec2(.006*(m.x+m.z),.16*m.y+.15*seams));
        rockTex*=.84+strat*.36;
        closeColor=mix(closeColor,grass*.86,smoothstep(.72,.83,seams)*smoothstep(.4,.78,env.g)*.49*(1.-mountain));
      }
      rockTex*=vec3(4.38,4.54,5.09);
      vec3 tex=mix(grassTex*.66+variation*.34,rockTex,rockMix);
      tex=mix(tex,texture2D(snowMap,xm*.125).rgb*1.51,snow);
      if (paint.g>.05) {
        vec3 field=mix(vec3(.32,.43,.15),vec3(.78,.61,.26),smoothstep(.15,.85,paint.g));
        closeColor=mix(closeColor,field+textureNoise*.6,smoothstep(.05,.23,paint.g)*.86);
      }
      float path=smoothstep(.085,.915,max(road,paint.r)+(tiling-.5)*.24);
      vec3 ground=mix(texture2D(pathMap,u*.5).rgb,texture2D(stoneMap,u).rgb,paved);
      vec3 localTex=mix(closeColor*tex,ground*1.08,path);
      vec3 bump=mix(texture2D(grassNorm,u).rgb,stoneNormal,rockMix);
      localTex*=(1.+(bump.x-.5)*.54+(bump.y-.5)*.31);
      closeColor=mix(closeColor,localTex,fade*.82);
      closeColor*=1.-.33*paint.b;
    }
    closeColor=mix(closeColor,vec3(.616,.491,.345),smoothstep(.94,4.,d)*road*.85);
    if (lines.g+lines.b>.01) {
      float flow=fbm(xm*vec2(.018,.048)+time*vec2(.015,-.006));
      float ripple=fbm(xm*vec2(.155,.51)+time*vec2(.031,.017));
      float glint=pow(max(0.,dot(ray,reflect(-sun,vec3(0.,1.,0.))*(-1.))+ripple*.025),36.);
      float fresnel=pow(1.-max(.0,abs(ray.y)),2.4);
      vec3 current=mix(vec3(.047,.185,.181),vec3(.22,.392,.356),.68*flow+.32*ripple);
      current=mix(current,vec3(.463,.616,.692),fresnel*.74);
      current+=vec3(.46,.48,.465)*smoothstep(.725,.93,ripple*.63+flow*.37)+.36*glint;
      float foam=(1.-smoothstep(.34,.73,lines.b))*(.36+.64*ripple);
      current=mix(current,vec3(.65,.742,.715),foam);
      closeColor=mix(closeColor,vec3(.302,.264,.211)+textureNoise,lines.g*.83);
      closeColor=mix(closeColor,current,lines.b);
      reflective=lines.b;
    }
    closeColor*=mix(terrainLight,ambient,near*.21);
    color=mix(base*shade,closeColor,localRegion*.73+near*.27);
    color*=mix(1.,terrainLight,.20*high);
    color+=((fbm(g*.0016)-.5)*.053+(fbm(g*.012)-.5)*.08)*high;
    if(mapStyle==1) color=heightTint(rawM)*(.78+.43*lit);
    if(mapStyle==2) color=biomeTint(env,rawM)*(.78+.43*lit);
    if(contour>.5){
      float steps=smoothstep(40.,290.,span);
      float lines=rawM/(span>170.?250.:span>12.?50.:10.);
      float aa=fwidth(lines);
      float edge=abs(fract(lines+.5)-.5)/(aa+.0001);
      color=mix(color,vec3(.084,.102,.079),.52*(1.-smoothstep(.3,1.2,edge))*(1.-smoothstep(.34,1.1,aa)));
    }
  }
  if(portAmount>.001&&reflective>.01&&abs(eyeVec.y-portLevel)<.0011) {
    vec4 proj=portView*vec4(eyeVec.x,portLevel,eyeVec.z,1.);
    vec2 p=proj.xy/proj.w*.5+.5;
    vec2 metre=eyeVec.xz*1000.+localEye.xy;
    vec2 noise=vec2(fbm(metre*vec2(.109,.39)+time*vec2(.05,-.164)),
                    fbm(metre*vec2(.051,.44)+time*vec2(.133,.097)))-.5;
    float fresnel=pow(1.-clamp(abs(ray.y),0.,1.),2.);
    vec2 shift=noise*vec2(.022,.062)*(.65+fresnel);
    vec2 q=p+shift;
    float edge=1.-smoothstep(.45,.50,max(abs(q.x-.5),abs(q.y-.5)));
    vec4 reflection=texture2D(portMap,clamp(q,0.,1.));
    vec3 reflected=pow(max(vec3(0.),reflection.rgb),vec3(.45455));
    reflected=mix(reflected,vec3(.06,.21,.25),.12);
    color=mix(color,reflected,portAmount*edge*reflection.a*reflective*(.31+.55*fresnel));
  }
  if (mapStyle==0) {
    float snowCap=smoothstep(.63,.92,color.r);
    vec3 grade=pow(max(vec3(0.),color),vec3(1.19,1.16,1.12))*vec3(.965,.965,.945);
    color=mix(color,mix(grade,color,snowCap),.94*high);
  }
  if(shadeActive>.001) {
    vec4 sc=sunSpace*vec4(eyeVec,1.);
    vec3 q=sc.xyz/sc.w;
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.&&q.z>0.) {
      q.z-=.000035;
      float coverage=texture(sunDepth,q);
      float edge=max(abs(q.x-.5),abs(q.y-.5));
      color*=mix(vec3(1.),vec3(.49,.555,.67),shadeActive*(1.-coverage)*(1.-smoothstep(.4,.5,edge)));
    }
  }
  color=daylight(color);
  if (clouds>.01 && mapStyle==0) {
    float shadow=vapour((g+sun.xz*18.)*.00107+time*.000047);
    color*=1.-shadow*.22*clouds;
    vec2 pos=(g-65.*ray.xz/min(-.12,ray.y))*.00107+time*.000047;
    float cloud=vapour(pos);
    color=mix(color,daylight(vec3(.955,.967,.993)),cloud*high*.24*clouds*smoothstep(30.,720.,span));
  }
  float faded=smoothstep(.0,.16,over);
  color=mix(color,daylight(vec3(.22,.305,.329)+.18*ns),faded*.93);
  color=fogged(color,d,ray);
  gl_FragColor=vec4(color,1.);
}`
