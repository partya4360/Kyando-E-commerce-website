import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, formatPrice } from '../utils/api.js';
import Icon from './Icon.jsx';
import '../styles/sakhi-chat.css';

const suggestedQuestions = [
  'Ask me anything',
  'Help me choose a bra',
  'Generate a product photo',
  'Shipping & delivery',
  'Returns & support'
];

const welcomeMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi, I’m Sakhi! Ask me in your language about Kyando or anything else.'
};

const isProductQuestion = (text) => (
  /\b(?:bras?|bralettes?|pant(?:y|ies)|products?|shop(?:ping)?|collection|recommend(?:ed|ation)?|photos?|images?|pictures?|buy|browse)\b/i.test(text)
);

const isImageGenerationRequest = (text) => {
  const asksToCreate = /\b(?:generate|create|make|draw|design)\b|generat|banav|tayar|तयार|बनव/i.test(text);
  const asksForVisual = /\b(?:photos?|images?|pictures?|illustration|artwork|bras?|pant(?:y|ies)|lingerie|products?)\b|फोटो|चित्र/i.test(text);
  return asksToCreate && asksForVisual;
};

function getRecommendedProducts(products, question) {
  const query = question.toLowerCase();
  const wantsBras = /\bbras?|bralettes?\b/i.test(query);
  const wantsPanties = /\bpant(?:y|ies)\b/i.test(query);
  const terms = query.match(/[a-z0-9]{3,}/g) || [];
  const ignoredTerms = new Set(['the', 'and', 'for', 'with', 'you', 'your', 'can', 'show', 'some', 'please', 'product', 'products', 'photo', 'photos', 'image', 'images']);

  return products
    .filter((product) => {
      const category = String(product.category || '').toLowerCase();
      return Number(product.stock) > 0 &&
        product.imageUrl &&
        (!wantsBras && !wantsPanties ||
          (wantsBras && category.includes('bra')) ||
          (wantsPanties && category.includes('pant')));
    })
    .map((product) => {
      const name = String(product.name || '').toLowerCase();
      const category = String(product.category || '').toLowerCase();
      const description = String(product.description || '').toLowerCase();
      const score = terms.reduce((total, term) => {
        if (ignoredTerms.has(term)) return total;
        if (name.includes(term)) return total + 4;
        if (category.includes(term)) return total + 3;
        return description.includes(term) ? total + 1 : total;
      }, 0);

      return { product, score };
    })
    .sort((left, right) => (
      right.score - left.score ||
      Number(right.product.rating || 0) - Number(left.product.rating || 0) ||
      Number(right.product.numReviews || 0) - Number(left.product.numReviews || 0)
    ))
    .slice(0, 3)
    .map(({ product }) => product);
}

export default function SakhiChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([welcomeMessage]);
  const [isSending, setIsSending] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [error, setError] = useState('');
  const [catalogError, setCatalogError] = useState('');
  const messagesEndRef = useRef(null);
  const nextMessageId = useRef(0);
  const catalogRef = useRef([]);
  const catalogLoadedRef = useRef(false);
  const catalogRequestRef = useRef(null);

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages, isSending, error]);

  const loadCatalog = () => {
    if (catalogLoadedRef.current) return Promise.resolve(catalogRef.current);
    if (catalogRequestRef.current) return catalogRequestRef.current;

    catalogRequestRef.current = apiRequest('/api/products')
      .then((products) => {
        if (!Array.isArray(products)) throw new Error('The product catalog response was invalid.');
        catalogRef.current = products;
        catalogLoadedRef.current = true;
        setCatalogError('');
        return products;
      })
      .catch((requestError) => {
        console.error('Could not load product photos for Sakhi:', requestError);
        setCatalogError('Product photos could not be loaded right now. You can still chat with Sakhi.');
        return [];
      })
      .finally(() => {
        catalogRequestRef.current = null;
      });

    return catalogRequestRef.current;
  };

  const toggleChat = () => {
    const opening = !isOpen;
    setIsOpen(opening);
    if (opening) loadCatalog();
  };

  const sendMessage = async (message) => {
    const text = message.trim();
    if (!text || isSending) return;

    setInput('');
    setError('');
    setIsSending(true);
    const wantsGeneratedImage = isImageGenerationRequest(text);
    setIsGeneratingImage(wantsGeneratedImage);

    const userMessage = { id: `${nextMessageId.current++}-user`, role: 'user', text };
    const history = messages
      .filter((item) => item.id !== 'welcome')
      .slice(-9)
      .map(({ role, text: messageText }) => ({ role, text: messageText }));
    const catalogPromise = !wantsGeneratedImage && isProductQuestion(text)
      ? loadCatalog()
      : Promise.resolve([]);
    setMessages((current) => [...current, userMessage]);

    try {
      let assistantMessage;
      if (wantsGeneratedImage) {
        const { image } = await apiRequest('/api/assistant/generate-image', {
          method: 'POST',
          body: JSON.stringify({ prompt: text })
        });
        assistantMessage = {
          id: `${nextMessageId.current++}-assistant`,
          role: 'assistant',
          text: 'Here is your AI-generated image. It is an example, not an actual Kyando product.',
          image: `data:${image.mimeType};base64,${image.data}`
        };
      } else {
        const { reply } = await apiRequest('/api/assistant/chat', {
          method: 'POST',
          body: JSON.stringify({ messages: [...history, { role: 'user', text }] })
        });
        const products = await catalogPromise;
        assistantMessage = {
          id: `${nextMessageId.current++}-assistant`,
          role: 'assistant',
          text: reply,
          products: getRecommendedProducts(products, text)
        };
      }
      setMessages((current) => [...current, assistantMessage]);
    } catch (requestError) {
      setMessages((current) => current.filter((item) => item.id !== userMessage.id));
      setInput(text);
      setError(requestError.message || 'The assistant could not reply right now. Please try again.');
    } finally {
      setIsSending(false);
      setIsGeneratingImage(false);
    }
  };

  const submitMessage = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  return (
    <aside className="sakhi-chat" aria-label="Sakhi customer support chat">
      {isOpen && (
        <section className="sakhi-chat-panel" aria-label="Chat with Sakhi">
          <header className="sakhi-chat-header">
            <span className="sakhi-avatar" aria-hidden="true"><Icon name="woman" /></span>
            <div className="sakhi-chat-heading">
              <strong>Sakhi</strong>
              <span>General AI & Kyando shopping assistant</span>
            </div>
            <button
              className="sakhi-close-button"
              type="button"
              aria-label="Close Sakhi chat"
              onClick={() => setIsOpen(false)}
            >
              <Icon name="close" />
            </button>
          </header>
          <div className="sakhi-chat-messages" aria-live="polite">
            {messages.map((message) => (
              <div className={`sakhi-message sakhi-message-${message.role}`} key={message.id}>
                <p>{message.text}</p>
                {message.image && (
                  <div className="sakhi-generated-image">
                    <img src={message.image} alt="AI-generated product image" />
                    <a href={message.image} download="kyando-ai-generated.jpg">
                      Download image
                    </a>
                  </div>
                )}
                {message.products?.length > 0 && (
                  <div className="sakhi-recommended-products" aria-label="Recommended products">
                    {message.products.map((product) => (
                      <Link
                        className="sakhi-product-card"
                        key={product._id}
                        to={`/products/${product._id}`}
                        onClick={() => setIsOpen(false)}
                      >
                        <img src={product.imageUrl} alt={product.name} loading="lazy" />
                        <span className="sakhi-product-name">{product.name}</span>
                        <span className="sakhi-product-price">{formatPrice(product.price)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isSending && (
              <div className="sakhi-typing" role="status">
                {isGeneratingImage ? 'Sakhi is creating your image…' : 'Sakhi is typing…'}
              </div>
            )}
            {error && <p className="sakhi-error" role="alert">{error}</p>}
            {catalogError && <p className="sakhi-error" role="status">{catalogError}</p>}
            {messages.length === 1 && !isSending && (
              <div className="sakhi-suggestions" aria-label="Suggested questions">
                {suggestedQuestions.map((question) => (
                  <button key={question} type="button" onClick={() => sendMessage(question)}>
                    {question}
                  </button>
                ))}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
          <form className="sakhi-chat-form" onSubmit={submitMessage}>
            <input
              aria-label="Message Sakhi"
              placeholder="Ask Sakhi a question..."
              value={input}
              maxLength={1000}
              onChange={(event) => setInput(event.target.value)}
            />
            <button type="submit" aria-label="Send message" disabled={!input.trim() || isSending}>
              <Icon name="arrow" />
            </button>
          </form>
          <p className="sakhi-image-disclaimer">
            AI images are examples, not store products. Generation uses Gemini API quota.
          </p>
        </section>
      )}
      <button
        className={`sakhi-chat-launcher${isOpen ? ' is-open' : ''}`}
        type="button"
        aria-label={isOpen ? 'Close Sakhi chat' : 'Chat with Sakhi'}
        aria-expanded={isOpen}
        onClick={toggleChat}
      >
        <span className="sakhi-avatar" aria-hidden="true"><Icon name={isOpen ? 'close' : 'woman'} /></span>
        <span>{isOpen ? 'Close chat' : 'Chat with Sakhi'}</span>
      </button>
    </aside>
  );
}
