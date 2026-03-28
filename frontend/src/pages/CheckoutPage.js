// CheckoutPage.js

// Function to create a simple checkout page
function renderCheckoutPage() {
    const container = document.createElement('div');
    container.className = 'checkout-container';

    const header = document.createElement('h1');
    header.textContent = 'Checkout';
    container.appendChild(header);

    const form = document.createElement('form');
    form.innerHTML = `
        <label for='name'>Name:</label>
        <input type='text' id='name' required />

        <label for='email'>Email:</label>
        <input type='email' id='email' required />

        <label for='address'>Address:</label>
        <input type='text' id='address' required />

        <label for='card-info'>Credit Card Info:</label>
        <input type='text' id='card-info' required />

        <button type='submit'>Pay Now</button>
    `;

    form.onsubmit = function (e) {
        e.preventDefault();
        alert('Checkout Complete!'); // Add your payment processing logic here
    };

    container.appendChild(form);
    document.body.appendChild(container);
}

// Call the function to render the checkout page
renderCheckoutPage();