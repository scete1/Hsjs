// PaymentButton.js

class PaymentButton extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
    }

    connectedCallback() {
        this.render();
        this.addEventListeners();
    }

    render() {
        this.shadowRoot.innerHTML = `
            <style>
                button {
                    padding: 10px 20px;
                    font-size: 16px;
                    cursor: pointer;
                }
            </style>
            <div>
                <label for="gateway">Choose a payment gateway:</label>
                <select id="gateway">
                    <option value="paypal">PayPal</option>
                    <option value="stripe">Stripe</option>
                    <option value="square">Square</option>
                </select>
                <button id="payButton">Pay Now</button>
            </div>
        `;
    }

    addEventListeners() {
        this.shadowRoot.querySelector('#payButton').addEventListener('click', () => {
            const selectedGateway = this.shadowRoot.querySelector('#gateway').value;
            this.handlePayment(selectedGateway);
        });
    }

    handlePayment(gateway) {
        alert(`Processing payment through ${gateway}`);
        // Add actual payment processing logic here
    }
}

customElements.define('payment-button', PaymentButton);