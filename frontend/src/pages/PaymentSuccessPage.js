import React from 'react';

class PaymentSuccessPage extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            paymentStatus: 'checking', // initial state is checking
        };
    }

    componentDidMount() {
        this.checkPaymentStatus();
    }

    checkPaymentStatus = () => {
        // Simulate checking payment status
the initial state is checking
        setTimeout(() => {
            // For example, set it to 'success' after checking
            const isPaymentSuccessful = Math.random() > 0.5;  // Randomly simulate success or failure
            this.setState({
                paymentStatus: isPaymentSuccessful ? 'success' : 'error',
            });
        }, 2000); // simulates latency
    };

    renderContent() {
        const { paymentStatus } = this.state;

        switch (paymentStatus) {
            case 'checking':
                return <h2>Checking payment status...</h2>;
            case 'pending':
                return <h2>Your payment is pending...</h2>;
            case 'success':
                return <h2>Payment was successful!</h2>;
            case 'error':
                return <h2>There was an error processing your payment. Please try again.</h2>;
            default:
                return null;
        }
    }

    render() {
        return (
            <div>
                <h1>Payment Status</h1>
                {this.renderContent()}
            </div>
        );
    }
}

export default PaymentSuccessPage;