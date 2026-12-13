/**
 * Phone shows banner.jpg cropped so the logo and hoop sit together.
 * From 640px up, the wide band is unchanged.
 */
const BrandBanner = () => (
  <picture className="block w-full bg-black">
    <source media="(min-width: 640px)" srcSet="/banner-wide.jpg" />
    <img
      src="/banner.jpg"
      alt="HoopStats — Track Your Game. Own Your Stats."
      width={1760}
      height={576}
      className="block h-[10.5rem] w-full object-cover object-[23%_center] sm:h-40 sm:max-h-40 sm:object-cover sm:object-center"
    />
  </picture>
);

export default BrandBanner;
