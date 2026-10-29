const benefits = [
  {
    title: 'Comfortable Bra',
    description: 'Sumptuously soft for all-day indulgence.'
  },
  {
    title: 'Superior Support',
    description: 'Lifts and supports with confidence.'
  },
  {
    title: 'Trendy Fashion',
    description: 'Stay stylish with chic designs.'
  },
  {
    title: 'Versatile Collection',
    description: 'From essentials to statement pieces.'
  },
  {
    title: 'Thoughtful Design',
    description: 'Seamless comfort with meticulous detail.'
  },
  {
    title: 'Multiple Sizes Available',
    description: 'Find your perfect fit effortlessly.'
  }
];

export default function WhyChooseBraSection({ imageUrl }) {
  if (!imageUrl) return null;

  return (
    <section className="why-choose-bra-section" aria-labelledby="why-choose-bra-title">
      <img
        className="why-choose-bra-image"
        src={imageUrl}
        alt="A colorful collection of Kyando bras"
        loading="lazy"
      />
      <div className="why-choose-bra-content">
        <h2 id="why-choose-bra-title">
          Why choose <span>KYANDO<sup>®</sup></span> bra?
        </h2>
        <div className="why-choose-bra-benefits">
          {benefits.map((benefit) => (
            <article key={benefit.title}>
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
