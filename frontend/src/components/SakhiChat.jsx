import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';

const suggestedQuestions = [
  'Help me choose a bra',
  'Shipping & delivery',
  'Returns & support'
];

function getReply(message) {
  const question = message.toLowerCase();

  if (/size|sizing|fit|measure|bra/.test(question)) {
    return {
      text: 'For the best fit, check the size guide and details on each product page. You can explore our bra collection here.',
      action: { label: 'Shop bras', to: '/shop?category=Bra' }
    };
  }
  if (/deliver|shipping|ship|courier|when.*arriv/.test(question)) {
    return {
      text: 'Delivery options and any applicable charges are shown at checkout. Add your favourites to your bag to see the available options.',
      action: { label: 'View your bag', to: '/cart' }
    };
  }
  if (/return|refund|exchange|wrong|damag/.test(question)) {
    return {
      text: 'We’re happy to help with a return. Email hello@kyando.com with your order details and our team will guide you through the next steps.',
      action: { label: 'Return information', to: '/return' }
    };
  }
  if (/order|track|tracking|status/.test(question)) {
    return {
      text: 'I can’t look up live order updates just yet. Sign in to your account or email hello@kyando.com with your order number and our team can help.',
      action: { label: 'Sign in', to: '/login' }
    };
  }
  if (/pay|payment|checkout|card|upi/.test(question)) {
    return {
      text: 'You can review the payment options securely during checkout. If you have trouble placing an order, our team is happy to help.',
      action: { label: 'Go to checkout', to: '/checkout' }
    };
  }
  if (/human|person|team|contact|support|help/.test(question)) {
    return {
      text: 'You can reach the Kyando team at hello@kyando.com. Include your order number if your question is about an order.',
      action: { label: 'Contact us', to: '/about#contact' }
    };
  }
  if (/product|shop|collection|panty|panties/.test(question)) {
    return {
      text: 'I can help you find something lovely. Browse the latest Kyando collection and product details in our shop.',
      action: { label: 'Explore the shop', to: '/shop' }
    };
  }
  return {
    text: 'I can help with bra fit, products, orders, delivery, returns, and checkout. What would you like to know?'
  };
}

export default function SakhiChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 0,
      sender: 'sakhi',
      text: 'Hi, I’m Sakhi! I’m here to help you with your Kyando shopping.'
    }
  ]);
  const nextId = useRef(1);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages]);

  const sendMessage = (message) => {
    const text = message.trim();
    if (!text) return;

    const reply = getReply(text);
    setMessages((current) => [
      ...current,
      { id: nextId.current++, sender: 'you', text },
      { id: nextId.current++, sender: 'sakhi', ...reply }
    ]);
    setInput('');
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
              <span>Kyando shopping assistant</span>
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
              <div className={`sakhi-message sakhi-message-${message.sender}`} key={message.id}>
                <p>{message.text}</p>
                {message.action && (
                  <Link className="sakhi-message-action" to={message.action.to} onClick={() => setIsOpen(false)}>
                    {message.action.label}
                  </Link>
                )}
              </div>
            ))}
            {messages.length === 1 && (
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
              onChange={(event) => setInput(event.target.value)}
            />
            <button type="submit" aria-label="Send message" disabled={!input.trim()}>
              <Icon name="arrow" />
            </button>
          </form>
        </section>
      )}
      <button
        className={`sakhi-chat-launcher${isOpen ? ' is-open' : ''}`}
        type="button"
        aria-label={isOpen ? 'Close Sakhi chat' : 'Chat with Sakhi'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="sakhi-avatar" aria-hidden="true"><Icon name={isOpen ? 'close' : 'woman'} /></span>
        <span>{isOpen ? 'Close chat' : 'Chat with Sakhi'}</span>
      </button>
    </aside>
  );
}
