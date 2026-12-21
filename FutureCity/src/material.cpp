#include "../../Engine/Render/wet_surface.hpp"
#include "../../Engine/Render/cloud_volume.hpp"
static unsigned char cloud[96*96*96];
extern "C" unsigned char* mist(unsigned seed){
    gamegpt::cloud::fill<96>(cloud,seed);
    return cloud;
}
static unsigned char texels[512*512*4];
extern "C" unsigned char* asphalt(unsigned seed){
    gamegpt::wet::generate(texels,512,seed);
    return texels;
}
