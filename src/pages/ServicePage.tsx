import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, ChevronRight, Heart, Home } from 'lucide-react';
import { CARE_SERVICES, getServiceBySlug } from '../data/services';
import { ResilientImage } from '../components/ResilientImage';
import { NotFoundPage } from './NotFoundPage';

/** /services/:slug — one page per Carepoint service (Elder Care, Child Care, …). */
export const ServicePage: React.FC = () => {
  const { slug } = useParams();
  const service = getServiceBySlug(slug);

  useEffect(() => {
    if (service) document.title = `${service.name} in Bangladesh — Carepoint`;
  }, [service]);

  if (!service) return <NotFoundPage />;

  const bookPath = `/services/${service.slug}/book`;
  const BadgeIcon = service.careTypes[0].icon;
  const otherServices = CARE_SERVICES.filter((s) => s.slug !== service.slug);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-600">
        <Link to="/" className="inline-flex items-center gap-1 hover:text-[#0B1F52]">
          <Home className="w-3.5 h-3.5" />
          <span className="sr-only sm:not-sr-only">Home</span>
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link to="/#services-section" className="hover:text-[#0B1F52]">
          Services
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-[#0B1F52] font-medium">{service.name}</span>
      </nav>

      {/* Hero */}
      <section className="bg-white border border-[#DCE6F7] rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-2 shadow-[0_24px_56px_-32px_rgba(11,31,82,0.25)]">
        <div className="p-7 sm:p-10 lg:p-12 flex flex-col justify-center gap-5 order-2 lg:order-1">
          <span className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-[#EBF2FF] border border-[#C9DAFB] text-xs font-semibold text-[#0B1F52]">
            <BadgeIcon className="w-4 h-4 text-[#1E50C8]" />
            {service.name}
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0B1F52] tracking-tight leading-[1.05]">
            {service.name}
          </h1>
          <p className="font-display text-xl sm:text-2xl font-semibold text-[#0B1F52] leading-snug">
            {service.headline}
          </p>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
            {service.intro}
          </p>
          <Link
            to={bookPath}
            className="inline-flex items-center gap-2 self-start px-6 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-full transition-colors shadow-sm"
          >
            Book {service.name}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="relative min-h-[240px] sm:min-h-[320px] lg:min-h-[440px] order-1 lg:order-2 bg-[#EBF2FF]">
          <ResilientImage
            src={service.heroImage}
            alt={service.heroAlt}
            className="absolute inset-0 w-full h-full object-cover"
            fallbackTitle={service.name}
          />
        </div>
      </section>

      {/* What you get */}
      <section aria-labelledby="what-you-get" className="space-y-6">
        <h2
          id="what-you-get"
          className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F52] text-center tracking-tight"
        >
          What You Get
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {service.whatYouGet.map((item) => (
            <div
              key={item.title}
              className="bg-[#F7FAFF] border border-[#DCE6F7] rounded-2xl p-5 text-center flex flex-col items-center gap-2.5"
            >
              <span className="w-12 h-12 rounded-2xl bg-white border border-[#DCE6F7] text-[#1E50C8] flex items-center justify-center">
                <item.icon className="w-6 h-6" strokeWidth={1.75} />
              </span>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#0B1F52]">
                {item.title}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Care types */}
      <section aria-labelledby="care-types" className="space-y-6">
        <div className="text-center space-y-1.5">
          <h2
            id="care-types"
            className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F52] tracking-tight"
          >
            {service.careTypesTitle}
          </h2>
          <p className="text-sm text-slate-600">Choose the type of care you need:</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {service.careTypes.map((type) => (
            <Link
              key={type.id}
              to={`${bookPath}?type=${type.id}`}
              className="group bg-white border border-[#DCE6F7] rounded-2xl overflow-hidden flex flex-col hover:shadow-md hover:border-[#C9DAFB] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E50C8]"
            >
              <div className="h-28 bg-gradient-to-br from-[#EBF2FF] via-[#F7FAFF] to-[#DCE9FC] flex items-center justify-center">
                {type.image ? (
                  <ResilientImage
                    src={type.image}
                    alt={type.name}
                    className="w-full h-full object-cover"
                    fallbackTitle={type.name}
                  />
                ) : (
                  <span className="w-16 h-16 rounded-2xl bg-white border border-[#DCE6F7] text-[#1E50C8] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <type.icon className="w-8 h-8" strokeWidth={1.6} />
                  </span>
                )}
              </div>
              <div className="p-4 flex items-end justify-between gap-3 flex-1">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B1F52]">{type.name}</h3>
                  <p className="text-xs text-[#1E50C8] font-medium mt-1">{type.short}</p>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{type.description}</p>
                </div>
                <span className="w-8 h-8 rounded-full border border-[#C9DAFB] bg-white text-[#1E50C8] group-hover:bg-[#1E50C8] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Call to action */}
      <section className="bg-[#EBF2FF] border border-[#C9DAFB] rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <span className="w-12 h-12 rounded-2xl bg-white text-[#1E50C8] flex items-center justify-center shrink-0">
            <Heart className="w-6 h-6" strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0B1F52]">
              Peace of mind for your family
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              With Carepoint, you&apos;re never alone in taking care of your loved ones.
            </p>
          </div>
        </div>
        <Link
          to={bookPath}
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B1F52] hover:bg-[#132F78] rounded-full transition-colors shrink-0"
        >
          Book Now
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      {/* Other services */}
      <section aria-labelledby="other-services" className="space-y-4 pb-4">
        <h2 id="other-services" className="font-display text-lg font-bold text-[#0B1F52]">
          Other Carepoint services
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {otherServices.map((s) => (
            <Link
              key={s.slug}
              to={`/services/${s.slug}`}
              className="px-4 py-2 text-sm font-medium text-[#0B1F52] bg-white border border-[#DCE6F7] hover:border-[#1E50C8] rounded-full transition-colors"
            >
              {s.name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
