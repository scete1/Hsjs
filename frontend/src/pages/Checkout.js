import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Truck, CreditCard, MapPin, Phone, MessageSquare, Building, Package, Home, Search, Loader2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';
import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const Checkout = () => {
  const { cart } = useCart();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const [deliveryType, setDeliveryType] = useState('branch');
  const [paymentMethod, setPaymentMethod] = useState('mono');

  // Nova Poshta states
  const [citySearch, setCitySearch] = useState('');
  const [cities, setCities] = useState([]);
  const [selectedCity, setSelectedCity] = useState(null);
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);

  const [warehouses, setWarehouses] = useState([]);
  const [postboxes, setPostboxes] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState(null);
  const [warehouseSearch, setWarehouseSearch] = useState('');
  const [showWarehouseDropdown, setShowWarehouseDropdown] = useState(false);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);

  const [formData, setFormData] = useState({
    name: user?.name || '',
    courier_address: '',
    phone: user?.phone || '',
    comment: '',
  });

  // Debounced city search
  useEffect(() => {
    if (citySearch.length < 2) {
      setCities([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoadingCities(true);
      try {
        const response = await axios.get(`${API}/novaposhta/cities?query=${encodeURIComponent(citySearch)}`);
        setCities(response.data.cities || []);
        setShowCityDropdown(true);
      } catch (error) {
        console.error('Error fetching cities:', error);
      } finally {
        setLoadingCities(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [citySearch]);

  // Fetch warehouses when city selected
  useEffect(() => {
    if (!selectedCity) {
      setWarehouses([]);
      setPostboxes([]);
      return;
    }

    const fetchWarehouses = async () => {
      setLoadingWarehouses(true);
      try {
        const response = await axios.get(`${API}/novaposhta/warehouses?city_ref=${selectedCity.ref}&search=${warehouseSearch}`);
        setWarehouses(response.data.warehouses || []);
        setPostboxes(response.data.postboxes || []);
      } catch (error) {
        console.error('Error fetching warehouses:', error);
      } finally {
        setLoadingWarehouses(false);
      }
    };

    const timer = setTimeout(fetchWarehouses, 300);
    return () => clearTimeout(timer);
  }, [selectedCity, warehouseSearch]);

  const handleCitySelect = (city) => {
    setSelectedCity(city);
    setCitySearch(city.name);
    setShowCityDropdown(false);
    setSelectedWarehouse(null);
    setWarehouseSearch('');
  };

  const handleWarehouseSelect = (warehouse) => {
    setSelectedWarehouse(warehouse);
    setShowWarehouseDropdown(false);
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('uk-UA').format(price);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const getShippingAddress = () => {
    if (!selectedCity) return '';
    
    let address = `${selectedCity.name}, Нова Пошта: `;
    if (deliveryType === 'branch' && selectedWarehouse) {
      address += `Відділення №${selectedWarehouse.number} (${selectedWarehouse.shortAddress})`;
    } else if (deliveryType === 'postbox' && selectedWarehouse) {
      address += `Поштомат №${selectedWarehouse.number} (${selectedWarehouse.shortAddress})`;
    } else if (deliveryType === 'courier') {
      address += `Кур'єр, ${formData.courier_address}`;
    }
    return address;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!selectedCity) {
      toast.error('Оберіть місто');
      return;
    }
    
    if ((deliveryType === 'branch' || deliveryType === 'postbox') && !selectedWarehouse) {
      toast.error('Оберіть відділення або поштомат');
      return;
    }
    
    if (deliveryType === 'courier' && !formData.courier_address) {
      toast.error('Вкажіть адресу доставки');
      return;
    }

    if (!formData.phone) {
      toast.error('Вкажіть телефон');
      return;
    }

    if (!formData.name) {
      toast.error('Вкажіть ім\'я та прізвище');
      return;
    }

    setLoading(true);
    try {
      const orderData = {
        shipping_address: getShippingAddress(),
        phone: formData.phone,
        name: formData.name,
        comment: formData.comment ? `${formData.comment} | Оплата: ${paymentMethod}` : `Оплата: ${paymentMethod}`
      };
      
      const token = localStorage.getItem('token');
      
      console.log('Creating order with data:', orderData);
      console.log('Using API:', API);
      console.log('Token:', token ? 'Present' : 'Missing');
      
      const response = await axios.post(`${API}/orders`, orderData, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      console.log('Order created:', response.data);
      const orderId = response.data.id;
      
      // Якщо післяплата - просто перенаправляємо на замовлення
      if (paymentMethod === 'postpay') {
        toast.success('Замовлення успішно оформлено! Оплатите при отриманні.');
        navigate(`/orders`);
        return;
      }
      
      // Якщо обрано оплату через Monobank, створюємо інвойс і перенаправляємо
      if (paymentMethod === 'mono') {
        try {
          const paymentUrl = `${API}/payments/mono/${orderId}`;
          console.log('Creating payment at:', paymentUrl);
          
          const paymentResponse = await axios.post(
            paymentUrl,
            {},
            {
              headers: {
                Authorization: `Bearer ${token}`
              }
            }
          );
          
          console.log('Payment response:', paymentResponse.data);
          
          if (paymentResponse.data && paymentResponse.data.pageUrl) {
            toast.success('Перенаправлення на оплату...');
            setTimeout(() => {
              window.location.href = paymentResponse.data.pageUrl;
            }, 500);
            return;
          } else {
            console.error('No pageUrl in response:', paymentResponse.data);
            toast.error('Помилка: не отримано посилання для оплати');
          }
        } catch (paymentError) {
          console.error('Payment error full:', paymentError);
          console.error('Payment error details:', {
            message: paymentError.message,
            response: paymentError.response?.data,
            status: paymentError.response?.status,
            url: paymentError.config?.url
          });
          
          const errorMessage = paymentError.response?.data?.detail || 
                              paymentError.response?.data?.message || 
                              paymentError.message ||
                              'Невідома помилка при створенні платежу';
          
          toast.error(`Помилка оплати: ${errorMessage}`);
          navigate(`/orders`);
          return;
        }
      }
      
      toast.success('Замовлення успішно оформлено!');
      navigate(`/orders`);
    } catch (error) {
      console.error('Order creation error:', error);
      toast.error(error.response?.data?.detail || 'Помилка при оформленні замовлення');
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    navigate('/auth');
    return null;
  }

  if (cart.items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 text-center">
        <h1 className="text-2xl font-bold mb-4">Кошик порожній</h1>
        <Link to="/catalog">
          <Button className="btn-primary">Перейти до каталогу</Button>
        </Link>
      </div>
    );
  }

  const currentList = deliveryType === 'postbox' ? postboxes : warehouses;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8" data-testid="checkout-page">
      <Link
        to="/catalog"
        className="inline-flex items-center gap-2 text-sm font-bold uppercase text-[#474A51] hover:text-[#0A0A0A] mb-8"
      >
        <ArrowLeft size={16} />
        Продовжити покупки
      </Link>

      <h1 className="text-3xl font-bold uppercase tracking-tight mb-8">Оформлення замовлення</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Form */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Delivery - Nova Poshta */}
            <div className="bg-white border border-[#EBECEE] p-6">
              <h2 className="flex items-center gap-2 font-bold uppercase tracking-wider mb-4">
                <Truck size={20} className="text-[#FF3B30]" />
                Доставка Новою Поштою
              </h2>
              
              <div className="space-y-4">
                {/* City Search */}
                <div className="relative">
                  <label className="label-industrial mb-2 block">
                    <MapPin size={14} className="inline mr-1" />
                    Місто *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={citySearch}
                      onChange={(e) => {
                        setCitySearch(e.target.value);
                        setSelectedCity(null);
                        setSelectedWarehouse(null);
                      }}
                      onFocus={() => cities.length > 0 && setShowCityDropdown(true)}
                      placeholder="Почніть вводити назву міста..."
                      className="w-full input-industrial pr-10"
                      data-testid="city-input"
                    />
                    {loadingCities && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[#474A51]" size={18} />
                    )}
                  </div>
                  
                  {/* City Dropdown */}
                  {showCityDropdown && cities.length > 0 && (
                    <div className="absolute z-20 w-full mt-1 bg-white border border-[#EBECEE] shadow-lg max-h-60 overflow-y-auto">
                      {cities.map((city, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleCitySelect(city)}
                          className="w-full px-4 py-3 text-left hover:bg-[#F7F7F8] border-b border-[#EBECEE] last:border-0"
                        >
                          <span className="font-medium">{city.name}</span>
                          {city.region && <span className="text-sm text-[#474A51] ml-2">({city.region})</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Delivery Type */}
                {selectedCity && (
                  <div>
                    <label className="label-industrial mb-3 block">Спосіб отримання *</label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label 
                        className={`flex items-center gap-3 p-4 border cursor-pointer transition-colors ${
                          deliveryType === 'branch' ? 'border-[#FF3B30] bg-red-50' : 'border-[#EBECEE] hover:border-[#0A0A0A]'
                        }`}
                        data-testid="delivery-branch"
                      >
                        <input
                          type="radio"
                          name="deliveryType"
                          value="branch"
                          checked={deliveryType === 'branch'}
                          onChange={(e) => {
                            setDeliveryType(e.target.value);
                            setSelectedWarehouse(null);
                          }}
                          className="w-5 h-5 accent-[#FF3B30]"
                        />
                        <div>
                          <Building size={20} className="text-[#FF3B30] mb-1" />
                          <p className="font-bold text-sm">Відділення</p>
                        </div>
                      </label>

                      <label 
                        className={`flex items-center gap-3 p-4 border cursor-pointer transition-colors ${
                          deliveryType === 'postbox' ? 'border-[#FF3B30] bg-red-50' : 'border-[#EBECEE] hover:border-[#0A0A0A]'
                        }`}
                        data-testid="delivery-postbox"
                      >
                        <input
                          type="radio"
                          name="deliveryType"
                          value="postbox"
                          checked={deliveryType === 'postbox'}
                          onChange={(e) => {
                            setDeliveryType(e.target.value);
                            setSelectedWarehouse(null);
                          }}
                          className="w-5 h-5 accent-[#FF3B30]"
                        />
                        <div>
                          <Package size={20} className="text-[#FF3B30] mb-1" />
                          <p className="font-bold text-sm">Поштомат</p>
                        </div>
                      </label>

                      <label 
                        className={`flex items-center gap-3 p-4 border cursor-pointer transition-colors ${
                          deliveryType === 'courier' ? 'border-[#FF3B30] bg-red-50' : 'border-[#EBECEE] hover:border-[#0A0A0A]'
                        }`}
                        data-testid="delivery-courier"
                      >
                        <input
                          type="radio"
                          name="deliveryType"
                          value="courier"
                          checked={deliveryType === 'courier'}
                          onChange={(e) => setDeliveryType(e.target.value)}
                          className="w-5 h-5 accent-[#FF3B30]"
                        />
                        <div>
                          <Home size={20} className="text-[#FF3B30] mb-1" />
                          <p className="font-bold text-sm">Кур'єр</p>
                        </div>
                      </label>
                    </div>
                  </div>
                )}

                {/* Warehouse/Postbox Selection */}
                {selectedCity && (deliveryType === 'branch' || deliveryType === 'postbox') && (
                  <div className="relative">
                    <label className="label-industrial mb-2 block">
                      {deliveryType === 'branch' ? (
                        <><Building size={14} className="inline mr-1" /> Відділення *</>
                      ) : (
                        <><Package size={14} className="inline mr-1" /> Поштомат *</>
                      )}
                    </label>
                    
                    <div className="relative">
                      <input
                        type="text"
                        value={selectedWarehouse ? `№${selectedWarehouse.number} - ${selectedWarehouse.shortAddress}` : warehouseSearch}
                        onChange={(e) => {
                          setWarehouseSearch(e.target.value);
                          setSelectedWarehouse(null);
                        }}
                        onFocus={() => setShowWarehouseDropdown(true)}
                        placeholder={`Пошук ${deliveryType === 'branch' ? 'відділення' : 'поштомату'}...`}
                        className="w-full input-industrial pr-10"
                        data-testid="warehouse-input"
                      />
                      {loadingWarehouses && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[#474A51]" size={18} />
                      )}
                    </div>

                    {/* Warehouse Dropdown */}
                    {showWarehouseDropdown && currentList.length > 0 && (
                      <div className="absolute z-20 w-full mt-1 bg-white border border-[#EBECEE] shadow-lg max-h-60 overflow-y-auto">
                        {currentList.map((wh, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleWarehouseSelect(wh)}
                            className="w-full px-4 py-3 text-left hover:bg-[#F7F7F8] border-b border-[#EBECEE] last:border-0"
                          >
                            <span className="font-mono font-bold text-[#FF3B30]">№{wh.number}</span>
                            <span className="ml-2">{wh.shortAddress}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    
                    {showWarehouseDropdown && !loadingWarehouses && currentList.length === 0 && selectedCity && (
                      <div className="absolute z-20 w-full mt-1 bg-white border border-[#EBECEE] shadow-lg p-4 text-center text-[#474A51]">
                        {deliveryType === 'postbox' ? 'Поштоматів не знайдено' : 'Відділень не знайдено'}
                      </div>
                    )}
                  </div>
                )}

                {/* Courier Address */}
                {selectedCity && deliveryType === 'courier' && (
                  <div>
                    <label className="label-industrial mb-2 block">
                      <Home size={14} className="inline mr-1" />
                      Адреса доставки *
                    </label>
                    <input
                      type="text"
                      name="courier_address"
                      value={formData.courier_address}
                      onChange={handleChange}
                      placeholder="вул. Хрещатик, 1, кв. 10"
                      className="w-full input-industrial"
                      required
                      data-testid="courier-address-input"
                    />
                  </div>
                )}

                {/* Name */}
                {selectedCity && (
                  <div>
                    <label className="label-industrial mb-2 block">
                      <Phone size={14} className="inline mr-1" />
                      Ім'я та прізвище *
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="Іван Петренко"
                      className="w-full input-industrial"
                      required
                      data-testid="name-input"
                    />
                  </div>
                )}

                {/* Phone */}
                <div>
                  <label className="label-industrial mb-2 block">
                    <Phone size={14} className="inline mr-1" />
                    Телефон *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+380 (96) 567-43-76"
                    className="w-full input-industrial"
                    required
                    data-testid="phone-input"
                  />
                </div>

                {/* Comment */}
                <div>
                  <label className="label-industrial mb-2 block">
                    <MessageSquare size={14} className="inline mr-1" />
                    Коментар до замовлення
                  </label>
                  <textarea
                    name="comment"
                    value={formData.comment}
                    onChange={handleChange}
                    placeholder="Додаткова інформація"
                    rows={2}
                    className="w-full input-industrial resize-none"
                    data-testid="comment-input"
                  />
                </div>
              </div>
            </div>

            {/* Payment */}
            <div className="bg-white border border-[#EBECEE] p-6">
              <h2 className="flex items-center gap-2 font-bold uppercase tracking-wider mb-4">
                <CreditCard size={20} className="text-[#FF3B30]" />
                Оплата
              </h2>
              
              <div className="space-y-3">
                {/* Plata by Mono */}
                <label 
                  className={`flex items-center gap-3 p-4 border cursor-pointer transition-colors ${
                    paymentMethod === 'mono' ? 'border-[#FF3B30] bg-red-50' : 'border-[#EBECEE] hover:border-[#0A0A0A]'
                  }`}
                  data-testid="payment-mono"
                >
                  <input
                    type="radio"
                    name="payment"
                    value="mono"
                    checked={paymentMethod === 'mono'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-5 h-5 accent-[#FF3B30]"
                  />
                  <div className="flex-1">
                    <p className="font-bold text-sm">Plata by Mono</p>
                    <p className="text-xs text-[#474A51]">Оплата карткою онлайн через monobank</p>
                  </div>
                  <div className="bg-black text-white px-3 py-1 text-sm font-bold rounded">
                    mono
                  </div>
                </label>

                {/* LiqPay */}
                <label 
                  className={`flex items-center gap-3 p-4 border cursor-pointer transition-colors ${
                    paymentMethod === 'liqpay' ? 'border-[#FF3B30] bg-red-50' : 'border-[#EBECEE] hover:border-[#0A0A0A]'
                  }`}
                  data-testid="payment-liqpay"
                >
                  <input
                    type="radio"
                    name="payment"
                    value="liqpay"
                    checked={paymentMethod === 'liqpay'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-5 h-5 accent-[#FF3B30]"
                  />
                  <div className="flex-1">
                    <p className="font-bold text-sm">LiqPay</p>
                    <p className="text-xs text-[#474A51]">Оплата карткою Visa/Mastercard</p>
                  </div>
                  <div className="bg-[#7AB72B] text-white px-3 py-1 text-sm font-bold rounded">
                    LiqPay
                  </div>
                </label>

                {/* Platon */}
                <label 
                  className={`flex items-center gap-3 p-4 border cursor-pointer transition-colors ${
                    paymentMethod === 'platon' ? 'border-[#FF3B30] bg-red-50' : 'border-[#EBECEE] hover:border-[#0A0A0A]'
                  }`}
                  data-testid="payment-platon"
                >
                  <input
                    type="radio"
                    name="payment"
                    value="platon"
                    checked={paymentMethod === 'platon'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-5 h-5 accent-[#FF3B30]"
                  />
                  <div className="flex-1">
                    <p className="font-bold text-sm">Platon</p>
                    <p className="text-xs text-[#474A51]">Безпечна оплата карткою</p>
                  </div>
                  <div className="bg-[#1E3A8A] text-white px-3 py-1 text-sm font-bold rounded">
                    Platon
                  </div>
                </label>

                {/* Післяплата */}
                <label 
                  className={`flex items-center gap-3 p-4 border cursor-pointer transition-colors ${
                    paymentMethod === 'postpay' ? 'border-[#FF3B30] bg-red-50' : 'border-[#EBECEE] hover:border-[#0A0A0A]'
                  }`}
                  data-testid="payment-postpay"
                >
                  <input
                    type="radio"
                    name="payment"
                    value="postpay"
                    checked={paymentMethod === 'postpay'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-5 h-5 accent-[#FF3B30]"
                  />
                  <div className="flex-1">
                    <p className="font-bold text-sm">Післяплата (Накладений платіж)</p>
                    <p className="text-xs text-[#474A51]">Оплата готівкою при отриманні на Новій Пошті</p>
                  </div>
                  <div className="bg-[#FF3B30] text-white px-3 py-1 text-sm font-bold rounded">
                    НП
                  </div>
                </label>
              </div>

              <p className="mt-4 text-xs text-[#474A51]">
                {paymentMethod === 'postpay' 
                  ? '* Ви сплатите при отриманні на відділенні Нової Пошти' 
                  : '* Після оформлення замовлення ви отримаєте посилання для оплати'
                }
              </p>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full btn-primary h-14 text-base"
              data-testid="place-order-btn"
            >
              {loading ? 'Оформлення...' : 'Оформити замовлення'}
            </Button>
          </form>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <div className="bg-white border border-[#EBECEE] p-6 sticky top-24">
            <h2 className="font-bold uppercase tracking-wider mb-4">Ваше замовлення</h2>
            
            <div className="space-y-4 mb-6">
              {cart.items.map((item) => (
                <div key={item.product_id} className="flex gap-3" data-testid={`order-item-${item.product_id}`}>
                  <div className="w-16 h-16 bg-[#F7F7F8] flex-shrink-0">
                    {item.image_url && (
                      <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.name}</p>
                    <p className="text-xs text-[#474A51]">{item.quantity} шт</p>
                    <p className="font-mono font-bold text-sm">{formatPrice(item.price * item.quantity)} ₴</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#EBECEE] pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#474A51]">Товари ({cart.items.length})</span>
                <span className="font-mono">{formatPrice(cart.total)} ₴</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#474A51]">Доставка</span>
                <span className="font-mono text-[#474A51]">За тарифами НП</span>
              </div>
              <div className="flex justify-between text-lg font-bold pt-2 border-t border-[#EBECEE]">
                <span>Разом</span>
                <span className="font-mono" data-testid="order-total">{formatPrice(cart.total)} ₴</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
