// No allocator or libc. All outputs are borrowed until the next call.
extern "C" double sine(double);
extern "C" double cosine(double);
constexpr double pi=3.141592653589793;
static float data[8192];
extern "C" float* buffer(){return data;}
static double sat(double x){return x<0?0:x>1?1:x;}
static double smooth(double x){x=sat(x);return x*x*(3-2*x);}

// GGX split-sum integration for the clear coat, glass and brightwork.
// Hammersley samples, separable Smith masking-shadowing, Schlick Fresnel.
extern "C" int reflectance(){
    constexpr double rough[]={.265,.135,.195};
    int n=0;
    for(double r:rough){
        double a=r*r,aa=a*a;
        for(int i=0;i<96;++i){
            double v=(i+.5)/96, vx=__builtin_sqrt(1-v*v),A=0,B=0;
            for(int j=0;j<256;++j){
                unsigned b=j;
                b=((b&85)<<1)|((b&170)>>1);
                b=((b&51)<<2)|((b&204)>>2);
                b=((b&15)<<4)|(b>>4);
                double u=(b+.5)/256,h=__builtin_sqrt((1-u)/(1+(aa-1)*u));
                double vh=v*h+vx*__builtin_sqrt(1-h*h)*cosine(2*pi*j/256);
                double l=2*vh*h-v;
                if(l<=0)continue;
                auto mask=[aa](double c){return 2*c/(c+__builtin_sqrt(aa+(1-aa)*c*c));};
                double vis=mask(v)*mask(l)*vh/(v*h);
                double f=1-vh; f=f*f*f*f*f;
                A+=vis*(1-f); B+=vis*f;
            }
            data[n++]=sat(A/256);data[n++]=sat(B/256);
        }
    }
    return n;
}
// A crowned ribbon with a turned edge. 280 design units per tyre radius.
// Alternating axial offsets separate the two families at intersections.
extern "C" int lace(int mobile){
    int n=0,steps=mobile?4:7,cols=mobile?4:6;
    constexpr double cross[]={-1,-.83,-.51,.51,.83,1};
    constexpr double depth[]={7,1.15,0,0,1.15,7};
    for(int i=0;i<18;i++)for(int dir=-1;dir<=1;dir+=2){
        for(int j=0;j<=steps;j++){
            double u=double(j)/steps,r=54+116*u;
            double sweep=4+40*u*(1.82-.82*u);
            double bend=smooth(u*7)*smooth((1-u)*7);
            double x=75-20*u+dir*3.85*bend*cosine((sweep-10)*pi/10);
            double width=3.48+1.98*smooth(1-u*3)+1.66*smooth(4*u-3);
            for(int k=0;k<cols;k++){
                int c=mobile?(k==1?2:k==2?3:k==3?5:0):k;
                double t=(20*i-5+dir*sweep)*pi/180+width*cross[c]/r;
                data[n++]=x-depth[c];data[n++]=r*cosine(t);data[n++]=-r*sine(t);
            }
        }
    }
    return n;
}
// Projected aluminium shop awning fascia in metres. Each pair defines
// a folded metal strip, with separate recessed shadow and highlight bands.
extern "C" int fascia(double height,double projection,int mobile){
    const double profile[][3]={{-.204,-.042,0},{-.204,.042,1},{-.183,.056,2},
        {-.153,.056,1},{-.133,.012,0},{-.097,.012,0},{-.080,.039,2},
        {.025,.039,3},{.042,.064,1},{.064,.064,2},{.080,.033,1},{.080,-.096,3}};
    int n=0;
    for(int j=0;j<12;j++){
        if(mobile&&(j==2||j==4||j==6||j==8||j==10))continue;
        data[n++]=height+profile[j][0];
        data[n++]=projection+profile[j][1];
        data[n++]=profile[j][2];
    }
    return n;
}

// A pair of arched steel knee braces between adjacent 8.85 m rank
// columns. Closed rectangular sections taper as they reach the girder.
extern "C" int braces(int mobile){
    int n=0,steps=mobile?5:10;
    double prev[4][3]={};
    for(int side=-1;side<=1;side+=2)for(int i=0;i<=steps;i++){
        double t=double(i)/steps,s=sine(t*pi/2),c=cosine(t*pi/2);
        double x=4.425+side*(4.255-1.98*(1-c)),y=3.32+1.61*s;
        double L=__builtin_sqrt(1.98*1.98*s*s+1.61*1.61*c*c);
        double nx=side*1.61*c/L,ny=1.98*s/L;
        double ring[4][3];
        for(int k=0;k<4;k++){
            double w=(k==0||k==3?-1:1)*(.115-.054*t);
            ring[k][0]=x+nx*w;ring[k][1]=y+ny*w;ring[k][2]=k<2?.113:-.113;
        }
        if(i)for(int k=0;k<4;k++){
            int next=(k+1)%4;
            for(int j=0;j<4;j++){
                int a=side>0?j:3-j;
                const double *p=(a<2?prev:ring)[a==0||a==3?k:next];
                for(int d=0;d<3;d++)data[n++]=p[d];
            }
            data[n++]=k;
        }
        for(int k=0;k<4;k++)for(int d=0;d<3;d++)prev[k][d]=ring[k][d];
    }
    return n;
}
