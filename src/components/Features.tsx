export default function Features() {
  const features = [
    { title: 'Premium Quality', description: 'We source only the finest fabrics for pieces that last.' },
    { title: 'Family Owned', description: 'Three generations of passion for fashion and service.' },
    { title: 'Timeless Designs', description: 'Curated collections that transcend seasonal trends.' },
  ];

  return (
    <section id="features" className="py-12 sm:py-16 lg:py-20 bg-brand-light">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12 text-center">
          {features.map((feature, index) => (
            <div key={feature.title} className="fade-in" style={{ transitionDelay: `${index * 200}ms` }}>
              <div className="flex justify-center mb-4 text-brand-accent">
                <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"></path></svg>
              </div>
              <h3 className="text-xl font-semibold mb-2 font-heading uppercase">{feature.title}</h3>
              <p className="text-brand-secondary">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
