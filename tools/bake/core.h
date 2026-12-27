// 离线建模与烘焙的底层：向量、距离场、网格化、减面、碎片切割、光线追踪。只在电脑上跑，不进包。
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <vector>
#include <string>
#include <functional>
#include <algorithm>
#include <map>
#include <queue>
#include <omp.h>
using std::vector; using std::string; using std::max; using std::min;
struct V3 { float x=0,y=0,z=0; V3(){} V3(float a,float b,float c):x(a),y(b),z(c){} V3 operator+(V3 b)const{return{x+b.x,y+b.y,z+b.z};} V3 operator-(V3 b)const{return{x-b.x,y-b.y,z-b.z};} V3 operator*(float k)const{return{x*k,y*k,z*k};} V3 operator*(V3 b)const{return{x*b.x,y*b.y,z*b.z};} V3 operator-()const{return{-x,-y,-z};} float& operator[](int i){return (&x)[i];} float operator[](int i)const{return (&x)[i];} void operator+=(V3 b){x+=b.x;y+=b.y;z+=b.z;} };
inline float dot(V3 a,V3 b){return a.x*b.x+a.y*b.y+a.z*b.z;} inline V3 cross(V3 a,V3 b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} inline float len(V3 a){return sqrtf(dot(a,a));} inline V3 norm(V3 a){float l=len(a);return l>1e-12f?a*(1/l):V3(0,1,0);} inline V3 vmin(V3 a,V3 b){return{min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};} inline V3 vmax(V3 a,V3 b){return{max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
inline float clampf(float v,float a=0,float b=1){return v<a?a:v>b?b:v;} inline float mixf(float a,float b,float t){return a+(b-a)*t;} inline V3 mix(V3 a,V3 b,float t){return a*(1-t)+b*t;} inline float sstep(float a,float b,float x){float t=clampf((x-a)/(b-a));return t*t*(3-2*t);}
inline V3 hex(int h){return{((h>>16)&255)/255.f,((h>>8)&255)/255.f,(h&255)/255.f};} inline V3 lin(V3 c){return{powf(max(c.x,0.f),2.2f),powf(max(c.y,0.f),2.2f),powf(max(c.z,0.f),2.2f)};}
struct Rng { uint32_t s; Rng(uint32_t v=1):s(v*2654435761u+12345u){next();} uint32_t next(){s^=s<<13;s^=s>>17;s^=s<<5;return s;} float f(){return (next()>>8)*(1.f/16777216.f);} float r(float a,float b){return a+(b-a)*f();} };
inline V3 rotv(V3 p,V3 ax,float a){ax=norm(ax);float c=cosf(a),s=sinf(a);return p*c+cross(ax,p)*s+ax*(dot(ax,p)*(1-c));}
inline float hash1(int x,int y,int z){uint32_t h=x*374761393u+y*668265263u+z*2147483647u;h=(h^(h>>13))*1274126177u;return ((h^(h>>16))&0xffffff)/16777215.f;}
inline float noise(V3 p){int X=(int)floorf(p.x),Y=(int)floorf(p.y),Z=(int)floorf(p.z);float fx=p.x-X,fy=p.y-Y,fz=p.z-Z;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);float r=0;for(int k=0;k<8;k++){int a=k&1,b=k>>1&1,c=k>>2;r+=hash1(X+a,Y+b,Z+c)*(a?fx:1-fx)*(b?fy:1-fy)*(c?fz:1-fz);}return r;}
inline float fbm(V3 p,int o=4){float s=0,a=.5f;for(int i=0;i<o;i++){s+=a*noise(p);p=p*2.03f+V3(7.1f,3.3f,5.7f);a*=.5f;}return s;}
// —— 距离场 ——
typedef std::function<float(V3)> F; struct S { F f; V3 lo,hi; };
inline float smin(float a,float b,float k){float h=max(k-fabsf(a-b),0.f)/k;return min(a,b)-h*h*k*.25f;}
inline S sph(V3 c,float r){return{[=](V3 p){return len(p-c)-r;},c-V3(r,r,r),c+V3(r,r,r)};}
inline S ell(V3 c,V3 r){return{[=](V3 p){V3 q=p-c;V3 a(q.x/r.x,q.y/r.y,q.z/r.z);V3 b(a.x/r.x,a.y/r.y,a.z/r.z);float k0=len(a),k1=len(b);return k1<1e-6f?-min(r.x,min(r.y,r.z)):k0*(k0-1)/k1;},c-r,c+r};}
inline S capf(V3 a,V3 b,float r1,float r2){float R=max(r1,r2);return{[=](V3 p){V3 d=b-a;float t=clampf(dot(p-a,d)/max(dot(d,d),1e-9f));return len(p-a-d*t)-mixf(r1,r2,t);},vmin(a,b)-V3(R,R,R),vmax(a,b)+V3(R,R,R)};}
inline S box(V3 c,V3 h,float r){return{[=](V3 p){V3 q=p-c;V3 d(fabsf(q.x)-h.x+r,fabsf(q.y)-h.y+r,fabsf(q.z)-h.z+r);V3 e(max(d.x,0.f),max(d.y,0.f),max(d.z,0.f));return len(e)+min(max(d.x,max(d.y,d.z)),0.f)-r;},c-h,c+h};}
inline S cyl(V3 a,V3 b,float r1,float r2,float rd){float R=max(r1,r2)+.01f;V3 ax=norm(b-a);float L=len(b-a);return{[=](V3 p){V3 q=p-a;float h=dot(q,ax),rr=len(q-ax*h),R0=mixf(r1,r2,clampf(h/L)),sl=(r1-r2)/L,cs=1/sqrtf(1+sl*sl);float dx=(rr-R0)*cs+rd,dy=fabsf(h-L*.5f)-L*.5f+rd;float ox=max(dx,0.f),oy=max(dy,0.f);return sqrtf(ox*ox+oy*oy)+min(max(dx,dy),0.f)-rd;},vmin(a,b)-V3(R,R,R),vmax(a,b)+V3(R,R,R)};}
inline S tor(V3 c,V3 ax,float R,float r){ax=norm(ax);float B=R+r;return{[=](V3 p){V3 q=p-c;float h=dot(q,ax),d=len(q-ax*h)-R;return sqrtf(d*d+h*h)-r;},c-V3(B,B,B),c+V3(B,B,B)};}
inline S U(vector<S> v){V3 lo=v[0].lo,hi=v[0].hi;for(auto&s:v){lo=vmin(lo,s.lo);hi=vmax(hi,s.hi);}return{[=](V3 p){float d=1e9f;for(auto&s:v)d=min(d,s.f(p));return d;},lo,hi};}
inline S SU(float k,vector<S> v){V3 lo=v[0].lo,hi=v[0].hi;for(auto&s:v){lo=vmin(lo,s.lo);hi=vmax(hi,s.hi);}return{[=](V3 p){float d=v[0].f(p);for(size_t i=1;i<v.size();i++)d=smin(d,v[i].f(p),k);return d;},lo,hi};}
inline S SUB(S a,S b,float k=.02f){return{[=](V3 p){return -smin(-a.f(p),b.f(p),k);},a.lo,a.hi};}
inline S INT(S a,S b,float k=.02f){return{[=](V3 p){return -smin(-a.f(p),-b.f(p),k);},vmax(a.lo,b.lo),vmin(a.hi,b.hi)};}
inline S shell(S a,float t){return{[=](V3 p){return fabsf(a.f(p)+t*.5f)-t*.5f;},a.lo,a.hi};}
inline S grow(S a,float t){return{[=](V3 p){return a.f(p)-t;},a.lo-V3(t,t,t),a.hi+V3(t,t,t)};}
inline S half(V3 c,V3 n){n=norm(n);return{[=](V3 p){return dot(p-c,n);},V3(-99,-99,-99),V3(99,99,99)};}
inline S rot(S a,V3 c,V3 ax,float ang){V3 lo(1e9f,1e9f,1e9f),hi=-lo;for(int i=0;i<8;i++){V3 q(i&1?a.hi.x:a.lo.x,i&2?a.hi.y:a.lo.y,i&4?a.hi.z:a.lo.z);q=rotv(q-c,ax,ang)+c;lo=vmin(lo,q);hi=vmax(hi,q);}return{[=](V3 p){return a.f(rotv(p-c,ax,-ang)+c);},lo,hi};}
inline S warp(S a,std::function<V3(V3)> w,float pad=.1f){return{[=](V3 p){return a.f(w(p));},a.lo-V3(pad,pad,pad),a.hi+V3(pad,pad,pad)};}
inline S disp(S a,std::function<float(V3)> d,float pad=.1f){return{[=](V3 p){return a.f(p)-d(p);},a.lo-V3(pad,pad,pad),a.hi+V3(pad,pad,pad)};}
// —— 网格 ——
struct Mesh { vector<V3> p,n; vector<int> t; vector<V3> uv; };
inline V3 grad(const F&f,V3 p,float e){return norm(V3(f(p+V3(e,0,0))-f(p-V3(e,0,0)),f(p+V3(0,e,0))-f(p-V3(0,e,0)),f(p+V3(0,0,e))-f(p-V3(0,0,e))));}
inline Mesh nets(const S&s,int res){V3 pad(.02f,.02f,.02f);V3 ex=s.hi-s.lo;float h=max(ex.x,max(ex.y,ex.z))/res;V3 lo=s.lo-V3(h,h,h)*2.f;int nx=(int)(ex.x/h)+5,ny=(int)(ex.y/h)+5,nz=(int)(ex.z/h)+5;vector<float> g((size_t)nx*ny*nz);
#pragma omp parallel for schedule(dynamic)
  for(int k=0;k<nz;k++)for(int j=0;j<ny;j++)for(int i=0;i<nx;i++)g[(size_t)(k*ny+j)*nx+i]=s.f(lo+V3(i*h,j*h,k*h));
  Mesh m;vector<int> id((size_t)nx*ny*nz,-1);auto G=[&](int i,int j,int k){return g[(size_t)(k*ny+j)*nx+i];};
  for(int k=0;k<nz-1;k++)for(int j=0;j<ny-1;j++)for(int i=0;i<nx-1;i++){int c=0;for(int q=0;q<8;q++)c|=(G(i+(q&1),j+(q>>1&1),k+(q>>2))<0)<<q;if(c==0||c==255)continue;V3 a;int n=0;for(int e=0;e<12;e++){static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};int u=E[e][0],v=E[e][1];if(((c>>u)&1)==((c>>v)&1))continue;float x=G(i+(u&1),j+(u>>1&1),k+(u>>2)),y=G(i+(v&1),j+(v>>1&1),k+(v>>2)),t=x/(x-y);V3 A(i+(u&1),j+(u>>1&1),k+(u>>2)),B(i+(v&1),j+(v>>1&1),k+(v>>2));a+=mix(A,B,t);n++;}id[(size_t)(k*ny+j)*nx+i]=(int)m.p.size();m.p.push_back(lo+a*(h/n));}
  auto I=[&](int i,int j,int k){return id[(size_t)(k*ny+j)*nx+i];};auto quad=[&](int a,int b,int c,int d,bool f){if(a<0||b<0||c<0||d<0)return;if(f){int q[6]={a,b,c,a,c,d};m.t.insert(m.t.end(),q,q+6);}else{int q[6]={a,c,b,a,d,c};m.t.insert(m.t.end(),q,q+6);}};
  for(int k=1;k<nz-1;k++)for(int j=1;j<ny-1;j++)for(int i=1;i<nx-1;i++){bool a=G(i,j,k)<0;if(a!=(G(i+1,j,k)<0))quad(I(i,j-1,k-1),I(i,j,k-1),I(i,j,k),I(i,j-1,k),a);if(a!=(G(i,j+1,k)<0))quad(I(i-1,j,k-1),I(i-1,j,k),I(i,j,k),I(i,j,k-1),a);if(a!=(G(i,j,k+1)<0))quad(I(i-1,j-1,k),I(i,j-1,k),I(i,j,k),I(i-1,j,k),a);}
  int N=(int)m.p.size();
#pragma omp parallel for schedule(dynamic,256)
  for(int i=0;i<N;i++)for(int r=0;r<3;r++){V3 n=grad(s.f,m.p[i],h*.3f);float d=clampf(s.f(m.p[i]),-h*.6f,h*.6f);m.p[i]=m.p[i]-n*d;}
  return m;}
struct Quad { double a[10]={0}; void add(V3 n,double d,double w){double x=n.x,y=n.y,z=n.z;double q[10]={x*x,x*y,x*z,x*d,y*y,y*z,y*d,z*z,z*d,d*d};for(int i=0;i<10;i++)a[i]+=q[i]*w;} void add(const Quad&o){for(int i=0;i<10;i++)a[i]+=o.a[i];} double err(V3 v)const{double x=v.x,y=v.y,z=v.z;return a[0]*x*x+2*a[1]*x*y+2*a[2]*x*z+2*a[3]*x+a[4]*y*y+2*a[5]*y*z+2*a[6]*y+a[7]*z*z+2*a[8]*z+a[9];} };
inline void decimate(Mesh&m,int target){ // 二次误差边折叠
  int N=(int)m.p.size(),T=(int)m.t.size()/3;if(T<=target)return;vector<Quad>q(N);vector<vector<int>>vf(N);vector<char>dead(T,0);auto fn=[&](int t,V3*P=nullptr){V3 a=m.p[m.t[t*3]],b=m.p[m.t[t*3+1]],c=m.p[m.t[t*3+2]];return cross(b-a,c-a);};
  for(int t=0;t<T;t++){V3 c=fn(t);float A=len(c);V3 n=norm(c);double d=-dot(n,m.p[m.t[t*3]]);for(int k=0;k<3;k++){q[m.t[t*3+k]].add(n,d,A+1e-6);vf[m.t[t*3+k]].push_back(t);}}
  struct E{double c;int a,b;int va,vb;V3 p;bool operator<(const E&o)const{return c>o.c;}};vector<int>ver(N,0);vector<char>gone(N,0);std::priority_queue<E>pq;
  auto push=[&](int a,int b){Quad s=q[a];s.add(q[b]);V3 best;double e=1e30;V3 A=m.p[a],B=m.p[b];for(float t:{0.f,.25f,.5f,.75f,1.f}){V3 p=mix(A,B,t);double c=s.err(p);if(c<e){e=c;best=p;}}double L=len(A-B);pq.push({e+L*L*1e-5,a,b,ver[a],ver[b],best});};
  for(int t=0;t<T;t++)for(int k=0;k<3;k++){int a=m.t[t*3+k],b=m.t[t*3+(k+1)%3];if(a<b)push(a,b);}
  int left=T;while(left>target&&!pq.empty()){E e=pq.top();pq.pop();int a=e.a,b=e.b;if(gone[a]||gone[b]||ver[a]!=e.va||ver[b]!=e.vb)continue;
    int shared=0;vector<int>na,nb;for(int t:vf[a])if(!dead[t])for(int k=0;k<3;k++){int v=m.t[t*3+k];if(v!=a&&std::find(na.begin(),na.end(),v)==na.end())na.push_back(v);}for(int t:vf[b])if(!dead[t])for(int k=0;k<3;k++){int v=m.t[t*3+k];if(v!=b&&std::find(nb.begin(),nb.end(),v)==nb.end())nb.push_back(v);}for(int v:na)if(v!=b&&std::find(nb.begin(),nb.end(),v)!=nb.end())shared++;if(shared>2)continue;
    bool bad=false;for(int s=0;s<2&&!bad;s++){int v=s?b:a,o=s?a:b;for(int t:vf[v]){if(dead[t])continue;int*i=&m.t[t*3];if(i[0]==o||i[1]==o||i[2]==o)continue;V3 P[3];for(int k=0;k<3;k++)P[k]=i[k]==v?e.p:m.p[i[k]];V3 n0=fn(t),n1=cross(P[1]-P[0],P[2]-P[0]);if(dot(norm(n0),norm(n1))<.25f||len(n1)<1e-10f){bad=true;break;}}}if(bad)continue;
    m.p[a]=e.p;q[a].add(q[b]);gone[b]=1;ver[a]++;for(int t:vf[b]){if(dead[t])continue;int*i=&m.t[t*3];if(i[0]==a||i[1]==a||i[2]==a){dead[t]=1;left--;continue;}for(int k=0;k<3;k++)if(i[k]==b)i[k]=a;vf[a].push_back(t);}vector<int>u;for(int t:vf[a])if(!dead[t])u.push_back(t);vf[a]=u;for(int t:u)for(int k=0;k<3;k++){int v=m.t[t*3+k];if(v!=a)push(min(a,v),max(a,v));}}
  vector<int>re(N,-1);Mesh o;for(int t=0;t<T;t++)if(!dead[t])for(int k=0;k<3;k++){int v=m.t[t*3+k];if(re[v]<0){re[v]=(int)o.p.size();o.p.push_back(m.p[v]);}o.t.push_back(re[v]);}m=o;}
inline void normals(Mesh&m,const S&s,float e){m.n.resize(m.p.size());for(size_t i=0;i<m.p.size();i++)m.n[i]=grad(s.f,m.p[i],e);}
inline void faceNormals(Mesh&m){m.n.assign(m.p.size(),V3());for(size_t t=0;t<m.t.size();t+=3){V3 c=cross(m.p[m.t[t+1]]-m.p[m.t[t]],m.p[m.t[t+2]]-m.p[m.t[t]]);for(int k=0;k<3;k++)m.n[m.t[t+k]]+=c;}for(auto&n:m.n)n=norm(n);}
inline Mesh tube(const vector<V3>&c,const vector<float>&r,int sides,bool capEnd=true){Mesh m;V3 up(0,0,1);int L=(int)c.size();V3 T0=norm(c[1]-c[0]);if(fabsf(dot(T0,up))>.9f)up=V3(1,0,0);V3 u=norm(cross(T0,up));for(int i=0;i<L;i++){V3 T=norm(c[min(i+1,L-1)]-c[max(i-1,0)]);u=norm(u-T*dot(u,T));V3 v=cross(T,u);for(int j=0;j<sides;j++){float a=j*6.2831853f/sides;V3 d=u*cosf(a)+v*sinf(a);m.p.push_back(c[i]+d*r[i]);m.n.push_back(d);}}
  for(int i=0;i<L-1;i++)for(int j=0;j<sides;j++){int a=i*sides+j,b=i*sides+(j+1)%sides;int q[6]={a,b,a+sides,b,b+sides,a+sides};m.t.insert(m.t.end(),q,q+6);}if(capEnd)for(int e=0;e<2;e++){int i=e?L-1:0;V3 T=norm(e?c[L-1]-c[L-2]:c[0]-c[1]);int o=(int)m.p.size();m.p.push_back(c[i]+T*r[i]*.7f);m.n.push_back(T);for(int j=0;j<sides;j++){int a=i*sides+j,b=i*sides+(j+1)%sides;if(e){int q[3]={a,b,o};m.t.insert(m.t.end(),q,q+3);}else{int q[3]={b,a,o};m.t.insert(m.t.end(),q,q+3);}}}return m;}
// —— 光线追踪 ——
struct Tri{V3 a,e1,e2;int id;}; struct Node{V3 lo,hi;int l,n;}; struct Hit{float t=1e9f,u=0,v=0;int id=-1;};
struct Bvh{ vector<Tri>T;vector<Node>N;
  void build(){N.clear();N.reserve(T.size()*2+2);if(T.empty())return;N.push_back({});split(0,0,(int)T.size());}
  static V3 cen(const Tri&t){return t.a+(t.e1+t.e2)*(1/3.f);} static void bb(const Tri&t,V3&lo,V3&hi){V3 b=t.a+t.e1,c=t.a+t.e2;lo=vmin(lo,vmin(t.a,vmin(b,c)));hi=vmax(hi,vmax(t.a,vmax(b,c)));}
  void split(int i,int b,int n){V3 lo(1e9f,1e9f,1e9f),hi=-lo,cl=lo,ch=hi;for(int k=b;k<b+n;k++){bb(T[k],lo,hi);V3 c=cen(T[k]);cl=vmin(cl,c);ch=vmax(ch,c);}N[i].lo=lo;N[i].hi=hi;if(n<=4){N[i].l=b;N[i].n=n;return;}
    int ax=0;V3 e=ch-cl;if(e.y>e.x)ax=1;if(e.z>e[ax])ax=2;int mid=b+n/2;float best=1e30f;int bs=-1,bx=0;auto area=[](V3 d){return d.x*d.y+d.y*d.z+d.z*d.x;};const int K=12;for(int a=0;a<3;a++){if(e[a]<1e-9f)continue;V3 L[K],H[K];int C[K]={0};for(int k=0;k<K;k++){L[k]=V3(1e9f,1e9f,1e9f);H[k]=-L[k];}for(int k=b;k<b+n;k++){int q=min(K-1,(int)((cen(T[k])[a]-cl[a])/e[a]*K));C[q]++;bb(T[k],L[q],H[q]);}float ra[K];int rc[K];V3 l(1e9f,1e9f,1e9f),h=-l;int c=0;for(int k=K-1;k>0;k--){l=vmin(l,L[k]);h=vmax(h,H[k]);c+=C[k];rc[k]=c;ra[k]=c?area(h-l):0;}l=V3(1e9f,1e9f,1e9f);h=-l;c=0;for(int k=0;k<K-1;k++){l=vmin(l,L[k]);h=vmax(h,H[k]);c+=C[k];if(!c||!rc[k+1])continue;float co=area(h-l)*c+ra[k+1]*rc[k+1];if(co<best){best=co;bs=k;bx=a;}}}
    if(bs>=0){auto it=std::partition(T.begin()+b,T.begin()+b+n,[&](const Tri&t){return min(K-1,(int)((cen(t)[bx]-cl[bx])/e[bx]*K))<=bs;});mid=(int)(it-T.begin());}if(mid<=b||mid>=b+n)mid=b+n/2;int l=(int)N.size();N.push_back({});N.push_back({});N[i].l=l;N[i].n=0;split(l,b,mid-b);split(l+1,mid,b+n-mid);}
  template<class Fn> bool trace(V3 o,V3 d,float tmax,Hit&h,Fn skip,bool any)const{if(N.empty())return false;V3 inv(1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z));h.t=tmax;h.id=-1;int st[64],sp=0;st[sp++]=0;auto bx=[&](const Node&n){float a=(n.lo.x-o.x)*inv.x,b=(n.hi.x-o.x)*inv.x,t0=min(a,b),t1=max(a,b);a=(n.lo.y-o.y)*inv.y;b=(n.hi.y-o.y)*inv.y;t0=max(t0,min(a,b));t1=min(t1,max(a,b));a=(n.lo.z-o.z)*inv.z;b=(n.hi.z-o.z)*inv.z;t0=max(t0,min(a,b));t1=min(t1,max(a,b));return t1>=max(t0,0.f)&&t0<h.t?max(t0,0.f):1e30f;};
    while(sp){const Node&n=N[st[--sp]];if(n.n){for(int k=n.l;k<n.l+n.n;k++){const Tri&t=T[k];V3 p=cross(d,t.e2);float det=dot(t.e1,p);if(fabsf(det)<1e-12f)continue;float iv=1/det;V3 s=o-t.a;float u=dot(s,p)*iv;if(u<0||u>1)continue;V3 q=cross(s,t.e1);float v=dot(d,q)*iv;if(v<0||u+v>1)continue;float w=dot(t.e2,q)*iv;if(w>1e-4f&&w<h.t&&!skip(t.id)){h.t=w;h.u=u;h.v=v;h.id=t.id;if(any)return true;}}continue;}float a=bx(N[n.l]),b=bx(N[n.l+1]);if(a<b){if(b<1e29f)st[sp++]=n.l+1;if(a<1e29f)st[sp++]=n.l;}else{if(a<1e29f)st[sp++]=n.l;if(b<1e29f)st[sp++]=n.l+1;}}return h.id>=0;}
};
