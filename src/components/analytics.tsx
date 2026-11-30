import Script from "next/script";

/**
 * Google Analytics 4 + Meta Pixel — loaded only when their IDs are configured.
 * Only anonymous page-view events are sent. Never pass names, emails, phone
 * numbers or addresses to analytics.
 */
export function Analytics({ nonce }: { nonce?: string }) {
  const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const safeGa = ga && /^G-[A-Z0-9]{4,20}$/.test(ga) ? ga : null;
  const safePixel = pixel && /^\d{5,20}$/.test(pixel) ? pixel : null;
  return (
    <>
      {safeGa && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${safeGa}`} strategy="afterInteractive" nonce={nonce} />
          <Script id="ga-init" strategy="afterInteractive" nonce={nonce}>
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${safeGa}',{anonymize_ip:true,allow_google_signals:false});`}
          </Script>
        </>
      )}
      {safePixel && (
        <Script id="meta-pixel" strategy="afterInteractive" nonce={nonce}>
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${safePixel}');fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}
