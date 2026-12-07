import { useState, useEffect } from 'react';
import axios from 'axios';

// Read the API base URL from Vite environment variables
const API_BASE_URL = import.meta.env.VITE_API_URL;

// Bypass Ngrok's free tier browser warning page for all Axios requests
axios.defaults.headers.common['ngrok-skip-browser-warning'] = 'true';

function App() {
  // State for storing the list of fruits
  const [fruits, setFruits] = useState([]);

  // State for form inputs (Controlled Components)
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');

  // State for editing fruit form (Selected fruit data)
  const [editingFruit, setEditingFruit] = useState(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');

  // State to switch between 'inventory' and 'revenue' tabs
  const [activeTab, setActiveTab] = useState('inventory');

  // States to store today's revenue summary and order list
  const [revenueSummary, setRevenueSummary] = useState({
    total_revenue: 0,
    total_cash: 0,
    total_transfer: 0
  });
  const [orders, setOrders] = useState([]);

  // Authentication states to store token and login form inputs
  const [token, setToken] = useState(localStorage.getItem('admin_token') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Global low-stock warning threshold (defaults to 3.0 kg, persisted in localStorage)
  const [globalThreshold, setGlobalThreshold] = useState(() => {
    const saved = localStorage.getItem('global_low_stock_threshold');
    return saved ? parseFloat(saved) : 3.0;
  });

  // States for optional per-fruit custom threshold in Add & Edit forms
  const [lowStockThreshold, setLowStockThreshold] = useState('');
  const [editLowStockThreshold, setEditLowStockThreshold] = useState('');

  // Search query state for filtering inventory table
  const [searchTerm, setSearchTerm] = useState('');

  // States for daily expenses and net profit calculation
  const [expenses, setExpenses] = useState([]);
  const [totalExpense, setTotalExpense] = useState(0);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseNote, setExpenseNote] = useState('');

  // Cumulative all-time break-even tracking state
  const [overallSummary, setOverallSummary] = useState({
    all_time_revenue: 0,
    all_time_expense: 0,
    net_balance: 0
  });

  // State to store the selected date for revenue filtering (defaults to today in YYYY-MM-DD format)
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    // Adjust for local timezone (Vietnam GMT+7) so the date doesn't shift backward
    const offset = today.getTimezoneOffset();
    const localToday = new Date(today.getTime() - (offset * 60 * 1000));
    return localToday.toISOString().split('T')[0];
  });

  // Configure Axios to automatically send the Bearer Token in headers
  const authHeaders = {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    }
  };

  // Handle Admin login submission
  const handleLogin = (e) => {
    e.preventDefault();
    axios.post(`${API_BASE_URL}/api/login`, { email, password })
      .then(response => {
        if (response.data.success) {
          const receivedToken = response.data.token;
          localStorage.setItem('admin_token', receivedToken); // Save token to browser / Lưu mã vào trình duyệt
          setToken(receivedToken);
          setEmail('');
          setPassword('');
        }
      })
      .catch(error => {
        alert(error.response?.data?.message || 'Đăng nhập thất bại! Vui lòng kiểm tra lại.');
      });
  };

  // Handle Admin logout
  // Xử lý đăng xuất và xóa mã khóa
  const handleLogout = () => {
    axios.post(`${API_BASE_URL}/api/logout`, {}, authHeaders)
      .finally(() => {
        localStorage.removeItem('admin_token');
        setToken('');
      });
  };

  // Fetch fruit data from Laravel API
  const fetchFruits = () => {
    axios.get(`${API_BASE_URL}/api/products/`) // API route for fetching products
      .then(response => {
        if (response.data.success) {
          setFruits(response.data.data);
        }
      })
      .catch(error => {
        console.error("Error fetching fruits:", error);
      });
  };

    const fetchRevenueReport = (dateToFetch = selectedDate) => {
    if (!token) return; // Do not fetch if not logged in

    axios.get(`${API_BASE_URL}/api/orders`, {
      params: { date: dateToFetch },
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      }
    })
      .then(response => {
        if (response.data.success) {
          setRevenueSummary(response.data.summary);
          setOrders(response.data.data);
        }
      })
      .catch(error => {
        // If token is invalid or expired (401), force logout
        if (error.response && error.response.status === 401) {
          localStorage.removeItem('admin_token');
          setToken('');
        }
      });

    // Also fetch daily expenses for the selected date
    axios.get(`${API_BASE_URL}/api/expenses`, {
      params: { date: dateToFetch }
    })
      .then(res => {
        if (res.data.success) {
          setTotalExpense(res.data.total_expense);
          setExpenses(res.data.data);
        }
      })
      .catch(err => console.error("Error fetching expenses:", err));
    
    // Fetch cumulative all-time break-even status
    axios.get(`${API_BASE_URL}/api/overall-summary`)
      .then(res => {
        if (res.data.success) {
          setOverallSummary(res.data);
        }
      })
      .catch(err => console.error("Error fetching overall summary:", err));
  };

  // Run fetchFruits when the component mounts
  useEffect(() => {
    if (token) { fetchFruits(); fetchRevenueReport(); }
  }, [token]);

  // Handle form submission to add new fruit
  const handleSubmit = (e) => {
    e.preventDefault(); // Prevent the page from reloading

    // Basic input validation before sending to API
    if (!name || !price || !stock) {
      alert("Vui lòng nhập đầy đủ thông tin trái cây!");
      return;
    }

    // Data object to send to the backend
    const newFruit = {
      name: name,
      price: parseInt(price),
      stock: parseFloat(stock),
      low_stock_threshold: lowStockThreshold !== '' ? parseFloat(lowStockThreshold) : null
    };

    // Send a POST request to the Laravel backend
    axios.post(`${API_BASE_URL}/api/products/`, newFruit)
      .then(response => {
        if (response.data.success) {
          alert("Thêm trái cây mới thành công!");
          // Reset the form inputs
          setName('');
          setPrice('');
          setStock('');
          setLowStockThreshold('');
          // Refresh the fruit list
          fetchFruits();
        }
      })
      .catch(error => {
        console.error("Error adding fruit:", error);
        alert("Có lỗi xảy ra khi thêm trái cây.");
      });
  };

  // Handle deleting a fruit item by its ID
  const handleDelete = (id, fruitName) => {
    // Show a confirmation dialog to the user before deleting
    if (window.confirm(`Bạn có chắc chắn muốn xóa loại trái cây "${fruitName}" này không?`)) {
      
      // Send a DELETE request to the Laravel backend API
      axios.delete(`${API_BASE_URL}/api/products/${id}`)
        .then(response => {
          if (response.data.success) {
            alert("Xóa trái cây thành công!");
            // Refresh the fruit inventory table / Tải lại bảng kho hàng trái cây
            fetchFruits();
          }
        })
        .catch(error => {
          console.error("Error deleting fruit:", error);
          alert("Có lỗi xảy ra khi xóa trái cây.");
        });
    }
  };

  // Set the selected fruit data into editing state and trigger modal
  const openEditModal = (fruit) => {
    setEditingFruit(fruit);
    setEditName(fruit.name);
    setEditPrice(fruit.price);
    setEditStock(fruit.stock);
    setEditLowStockThreshold(
      fruit.low_stock_threshold !== null && fruit.low_stock_threshold !== undefined
        ? fruit.low_stock_threshold
        : ''
    );
  };

  // Handle updating fruit data via API
  const handleUpdate = (e) => {
    e.preventDefault();

    if (!editName || !editPrice || !editStock) {
      alert("Vui lòng nhập đầy đủ thông tin chỉnh sửa!");
      return;
    }

    const updatedData = {
      name: editName,
      price: parseInt(editPrice),
      stock: parseFloat(editStock),
      low_stock_threshold: editLowStockThreshold !== '' ? parseFloat(editLowStockThreshold) : null
    };

    // Send a PUT request to update the product in MySQL
    axios.put(`${API_BASE_URL}/api/products/${editingFruit.id}`, updatedData)
      .then(response => {
        if (response.data.success) {
          alert("Cập nhật thông tin trái cây thành công!");

          // Reset editing state
          setEditingFruit(null);
          // Refresh table data
          fetchFruits();
        }
      })
      .catch(error => {
        console.error("Error updating fruit:", error);
        alert("Có lỗi xảy ra khi cập nhật trái cây.");
      });
  };

    // Quick restock handler for low-stock items directly from the table
  const handleQuickRestock = (fruit) => {
    const input = window.prompt(
      `Nhập thêm hàng cho "${fruit.name}" (Tồn kho hiện tại: ${fruit.stock} kg).\nNhập số kg mới lấy về:`
    );

    if (input === null) return; // Người dùng bấm Hủy

    const addedKg = parseFloat(input);
    if (isNaN(addedKg) || addedKg <= 0) {
      alert("Vui lòng nhập số kg hợp lệ lớn hơn 0!");
      return;
    }

    const newStock = parseFloat((parseFloat(fruit.stock) + addedKg).toFixed(1));

    const updatedData = {
      name: fruit.name,
      price: parseInt(fruit.price),
      stock: newStock,
      low_stock_threshold: fruit.low_stock_threshold !== null ? parseFloat(fruit.low_stock_threshold) : null
    };

    axios.put(`${API_BASE_URL}/api/products/${fruit.id}`, updatedData)
      .then(response => {
        if (response.data.success) {
          alert(`Đã nhập thêm ${addedKg} kg ${fruit.name} (Tổng kho mới: ${newStock} kg)!`);
          fetchFruits();
        }
      })
      .catch(error => {
        console.error("Error quick restocking:", error);
        alert("Có lỗi xảy ra khi nhập thêm hàng.");
      });
  };

    const handleAddExpense = (e) => {
    e.preventDefault();
    if (!expenseAmount || !expenseNote) {
      alert("Vui lòng nhập số tiền vốn và nội dung chi!");
      return;
    }

    axios.post(`${API_BASE_URL}/api/expenses`, {
      amount: parseInt(expenseAmount),
      note: expenseNote
    })
      .then(res => {
        if (res.data.success) {
          setExpenseAmount('');
          setExpenseNote('');
          fetchRevenueReport(selectedDate);
        }
      })
      .catch(() => alert("Lỗi khi lưu khoản chi!"));
  };

  const handleDeleteExpense = (id) => {
    if (window.confirm("Bạn muốn xóa khoản chi phí này?")) {
      axios.delete(`${API_BASE_URL}/api/expenses/${id}`)
        .then(res => {
          if (res.data.success) {
            fetchRevenueReport(selectedDate);
          }
        });
    }
  };

  // If no token exists, render the Login Screen and block access to Admin Dashboard
  if (!token) {
    return (
      <div className="container d-flex justify-content-center align-items-center vh-100">
        <div className="card shadow p-4 border-success" style={{ maxWidth: '400px', width: '100%' }}>
          <h3 className="text-center text-success fw-bold mb-4">Đăng Nhập Quản Trị</h3>
          <form onSubmit={handleLogin}>
            <div className="mb-3">
              <label className="form-label fw-semibold">Email quản trị</label>
              <input
                type="email"
                className="form-control"
                placeholder="admin@traicay.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="mb-3">
              <label className="form-label fw-semibold">Mật khẩu</label>
              <input
                type="password"
                className="form-control"
                placeholder="Nhập mật khẩu..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-success w-100 fw-bold">
              Đăng Nhập
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Count how many fruits are currently below their effective low-stock threshold
  const lowStockFruits = fruits.filter((fruit) => {
    const effectiveThreshold =
      fruit.low_stock_threshold !== null && fruit.low_stock_threshold !== undefined
        ? parseFloat(fruit.low_stock_threshold)
        : globalThreshold;
    return parseFloat(fruit.stock) < effectiveThreshold;
  });

  // Filter fruits by name (case-insensitive & Vietnamese accent-insensitive)
  const filteredFruits = fruits.filter((fruit) => {
    if (!searchTerm.trim()) return true;
    const normalize = (str) =>
      str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase();
    return normalize(fruit.name).includes(normalize(searchTerm.trim()));
  });

  return (
    <div className="container my-5">
      <div className="d-flex justify-content-end mb-2">
        <button className="btn btn-outline-danger btn-sm fw-bold" onClick={handleLogout}>
          Đăng xuất
        </button>
      </div>
      <h1 className="text-center text-success fw-bold mb-4">Hệ Thống Quản Lý Trái Cây</h1>

      {/* Navigation Tabs to switch between Inventory and Revenue Report */}
      <div className="d-flex justify-content-center mb-4">
        <div className="btn-group shadow-sm" role="group">
          <button
            type="button"
            className={`btn fw-bold px-4 py-2 ${activeTab === 'inventory' ? 'btn-success' : 'btn-outline-success'}`}
            onClick={() => setActiveTab('inventory')}
          >
            Quản Lý Kho Trái Cây
          </button>
          <button
            type="button"
            className={`btn fw-bold px-4 py-2 ${activeTab === 'revenue' ? 'btn-success' : 'btn-outline-success'}`}
            onClick={() => {
              setActiveTab('revenue');
              fetchRevenueReport(); // Refresh data whenever switching to this tab
            }}
          >
            Báo Cáo Doanh Thu Hôm Nay
          </button>
        </div>
      </div>

            {activeTab === 'inventory' ? (
        <div>
          {/* Low-Stock Summary Banner & Global Threshold Setting */}
          <div className="row g-3 mb-4 align-items-stretch">
            <div className="col-12 col-md-7">
              <div className={`card h-100 shadow-sm border-${lowStockFruits.length > 0 ? 'danger' : 'success'}`}>
                <div className="card-body d-flex justify-content-between align-items-center">
                  <div>
                    <h6 className="text-uppercase fw-bold text-muted mb-1">
                      Số Mặt Hàng Cần Nhập Gấp
                    </h6>
                    <h2 className={`fw-bold mb-0 ${lowStockFruits.length > 0 ? 'text-danger' : 'text-success'}`}>
                      {lowStockFruits.length} loại trái cây
                    </h2>
                    {lowStockFruits.length > 0 && (
                      <small className="text-danger fw-semibold">
                        Cần nhập: {lowStockFruits.map(f => f.name).join(', ')}
                      </small>
                    )}
                  </div>
                  <div className="fs-1">
                    {lowStockFruits.length > 0 ? '⚠️' : '✅'}
                  </div>
                </div>
              </div>
            </div>

            <div className="col-12 col-md-5">
              <div className="card h-100 shadow-sm bg-light border-warning">
                <div className="card-body d-flex flex-column justify-content-center">
                  <label htmlFor="globalThresholdInput" className="fw-bold text-dark mb-1">
                    Mức cảnh báo chung (kg):
                  </label>
                  <div className="input-group">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      id="globalThresholdInput"
                      className="form-control border-warning fw-bold"
                      value={globalThreshold}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        const newThreshold = isNaN(val) ? 3.0 : val;
                        setGlobalThreshold(newThreshold);
                        localStorage.setItem('global_low_stock_threshold', newThreshold);
                      }}
                    />
                    <span className="input-group-text bg-warning text-dark fw-bold">kg</span>
                  </div>
                  <small className="text-muted mt-1">Áp dụng cho các quả không đặt mức riêng.</small>
                </div>
              </div>
            </div>
          </div>

          <div className="row g-5">
            {/* Left Column: Add New Fruit Form */}
            <div className="col-12 col-lg-4">
              <div className="card shadow-sm p-4 border-success">
                <h4 className="text-success fw-bold mb-4">Thêm Trái Cây Mới</h4>
                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Tên trái cây</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="Ví dụ: Xoài Cát, Măng Cụt..." 
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Giá bán (đ/kg)</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      placeholder="Ví dụ: 50000" 
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Số lượng kho (kg)</label>
                    <input 
                      type="number" 
                      step="0.1" 
                      className="form-control" 
                      placeholder="Ví dụ: 15.5" 
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Mức cảnh báo riêng (kg) - Tùy chọn</label>
                    <input 
                      type="number" 
                      step="0.1" 
                      className="form-control" 
                      placeholder={`Bỏ trống dùng mức chung (${globalThreshold} kg)`}
                      value={lowStockThreshold}
                      onChange={(e) => setLowStockThreshold(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-success w-100 fw-bold mt-2">
                    Thêm Vào Kho
                  </button>
                </form>
              </div>
            </div>

            {/* Right Column: Fruit Inventory List */}
            <div className="col-12 col-lg-8">
              <div className="card shadow-sm p-4">
                <h4 className="text-dark fw-bold mb-4">Danh Sách Kho Hàng Hiện Tại</h4>
                <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-4">
                  <h4 className="text-dark fw-bold mb-0">Danh Sách Kho Hàng Hiện Tại</h4>
                  <div className="input-group" style={{ maxWidth: '300px' }}>
                    <input
                      type="text"
                      className="form-control border-success"
                      placeholder="Tìm tên trái cây..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                      <button
                        className="btn btn-outline-secondary"
                        type="button"
                        onClick={() => setSearchTerm('')}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-success">
                      <tr>
                        <th scope="col">ID</th>
                        <th scope="col">Tên Trái Cây</th>
                        <th scope="col">Giá Bán</th>
                        <th scope="col">Tồn Kho</th>
                        <th scope="col" className="text-center">Hành động</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFruits.map((fruit) => {
                        const effectiveThreshold =
                          fruit.low_stock_threshold !== null && fruit.low_stock_threshold !== undefined
                            ? parseFloat(fruit.low_stock_threshold)
                            : globalThreshold;
                        const isLowStock = parseFloat(fruit.stock) < effectiveThreshold;

                        return (
                          <tr key={fruit.id} className={isLowStock ? 'table-danger fw-semibold' : ''}>
                            <td className="fw-bold">#{fruit.id}</td>
                            <td>
                              {fruit.name}
                              {isLowStock && (
                                <span className="badge bg-danger ms-2">Sắp hết!</span>
                              )}
                              <div className="small text-muted fw-normal">
                                Ngưỡng báo: {effectiveThreshold} kg {fruit.low_stock_threshold !== null && fruit.low_stock_threshold !== undefined ? '(Riêng)' : '(Chung)'}
                              </div>
                            </td>
                            <td className="text-danger fw-semibold">
                              {fruit.price.toLocaleString('vi-VN')} đ
                            </td>
                            <td>
                              <span className={`badge ${isLowStock ? 'bg-danger' : 'bg-info text-dark'} fw-bold`}>
                                {fruit.stock} kg
                              </span>
                            </td>
                            <td className="text-center">
                              {/* Quick Restock button appears automatically when item is low on stock */}
                              {isLowStock && (
                                <button
                                  className="btn btn-success btn-sm fw-bold px-2 me-2"
                                  onClick={() => handleQuickRestock(fruit)}
                                >
                                  + Nhập thêm
                                </button>
                              )}
                              <button 
                                className="btn btn-outline-warning btn-sm fw-bold px-3 me-2"
                                data-bs-toggle="modal"
                                data-bs-target="#editModal"
                                onClick={() => openEditModal(fruit)}
                              >
                                Sửa
                              </button>
                              <button 
                                className="btn btn-outline-danger btn-sm fw-bold px-3"
                                onClick={() => handleDelete(fruit.id, fruit.name)}
                              >
                                Xóa
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        // Today's Revenue Report Dashboard
        <div>
                    {/* Cumulative Break-Even Tracking Banner (All-Time) */}
          <div className={`card shadow-sm p-4 mb-4 border-2 ${overallSummary.net_balance >= 0 ? 'border-success bg-success bg-opacity-10' : 'border-danger bg-danger bg-opacity-10'}`}>
            <div className="row align-items-center text-center text-md-start">
              <div className="col-12 col-md-7">
                <h5 className="fw-bold text-uppercase mb-1">
                  📊 Theo Dõi Hoàn Vốn Tích Lũy (Từ Lúc Nhập Hàng Đến Nay)
                </h5>
                <p className="mb-0 text-muted">
                  Tổng tiền vốn đã bỏ ra: <strong className="text-dark">{overallSummary.all_time_expense.toLocaleString('vi-VN')} đ</strong> | 
                  Tổng doanh thu bán được: <strong className="text-primary">{overallSummary.all_time_revenue.toLocaleString('vi-VN')} đ</strong>
                </p>
              </div>
              <div className="col-12 col-md-5 text-center text-md-end mt-3 mt-md-0">
                {overallSummary.net_balance < 0 ? (
                  <div>
                    <span className="badge bg-danger fs-6 mb-1">Chưa hoàn vốn</span>
                    <h3 className="text-danger fw-bold mb-0">
                      Còn thiếu: {Math.abs(overallSummary.net_balance).toLocaleString('vi-VN')} đ
                    </h3>
                  </div>
                ) : (
                  <div>
                    <span className="badge bg-success fs-6 mb-1">🎉 Đã hoàn đủ vốn!</span>
                    <h3 className="text-success fw-bold mb-0">
                      Lời tích lũy: +{overallSummary.net_balance.toLocaleString('vi-VN')} đ
                    </h3>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Date Filter Bar */}
          <div className="card shadow-sm p-3 mb-4 bg-light">
            <div className="row align-items-center">
              <div className="col-12 col-md-6 mb-2 mb-md-0">
                <h5 className="mb-0 fw-bold text-success">
                  Thống Kê Doanh Thu Ngày: <span className="text-dark">{selectedDate.split('-').reverse().join('/')}</span>
                </h5>
              </div>
              <div className="col-12 col-md-6 d-flex justify-content-md-end align-items-center gap-2">
                <label htmlFor="datePicker" className="fw-semibold mb-0 text-nowrap">Chọn ngày xem:</label>
                <input
                  type="date"
                  id="datePicker"
                  className="form-control w-auto fw-bold border-success"
                  value={selectedDate}
                  onChange={(e) => {
                    const newDate = e.target.value;
                    setSelectedDate(newDate);
                    fetchRevenueReport(newDate); // Fetch data immediately when date changes
                  }}
                />
              </div>
            </div>
          </div>

          {/* 3 Summary Cards using Bootstrap Grid */}
          <div className="row g-4 mb-4">
            <div className="col-12 col-md-4">
              <div className="card shadow-sm border-danger text-center p-3 h-100">
                <h6 className="text-muted fw-bold text-uppercase">Tổng Doanh Thu Hôm Nay</h6>
                <h2 className="text-danger fw-bold my-2">
                  {revenueSummary.total_revenue.toLocaleString('vi-VN')} đ
                </h2>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card shadow-sm border-success text-center p-3 h-100">
                <h6 className="text-muted fw-bold text-uppercase">Tiền Mặt Thu Được</h6>
                <h2 className="text-success fw-bold my-2">
                  {revenueSummary.total_cash.toLocaleString('vi-VN')} đ
                </h2>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="card shadow-sm border-primary text-center p-3 h-100">
                <h6 className="text-muted fw-bold text-uppercase">Tiền Chuyển Khoản (QR)</h6>
                <h2 className="text-primary fw-bold my-2">
                  {revenueSummary.total_transfer.toLocaleString('vi-VN')} đ
                </h2>
              </div>
            </div>
            {/* Net Profit & Expense Summary Cards */}
            <div className="col-12 col-md-6">
              <div className="card shadow-sm border-warning text-center p-3 h-100 bg-light">
                <h6 className="text-muted fw-bold text-uppercase">Tiền Vốn / Chi Phí Trong Ngày</h6>
                <h2 className="text-warning fw-bold my-2">
                  - {totalExpense.toLocaleString('vi-VN')} đ
                </h2>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <div className="card shadow-sm border-dark text-center p-3 h-100 bg-success bg-opacity-10">
                <h6 className="text-dark fw-bold text-uppercase">Lợi Nhuận Thực Tế (Lời Ròng)</h6>
                <h2 className={`fw-bold my-2 ${(revenueSummary.total_revenue - totalExpense) >= 0 ? 'text-success' : 'text-danger'}`}>
                  {(revenueSummary.total_revenue - totalExpense).toLocaleString('vi-VN')} đ
                </h2>
              </div>
            </div>
          </div>

          {/* Detailed Table of Today's Orders */}
          <div className="card shadow-sm p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h4 className="text-dark fw-bold mb-0">Lịch Sử Giao Dịch Trong Ngày</h4>
              <button className="btn btn-outline-secondary btn-sm fw-bold" onClick={fetchRevenueReport}>
                Làm mới số liệu
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-success">
                  <tr>
                    <th scope="col">Mã Đơn</th>
                    <th scope="col">Chi Tiết Trái Cây Đã Bán</th>
                    <th scope="col">Tiền Mặt</th>
                    <th scope="col">Chuyển Khoản</th>
                    <th scope="col">Tổng Hóa Đơn</th>
                    <th scope="col">Thời Gian</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center text-muted py-4">
                        Không có đơn hàng nào được ghi nhận trong ngày này.
                      </td>
                    </tr>
                  ) : (
                    orders.map((order) => (
                      <tr key={order.id}>
                        <td className="fw-bold">#{order.id}</td>
                        <td>{order.items_summary}</td>
                        <td className="text-success fw-semibold">
                          {order.cash_amount.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="text-primary fw-semibold">
                          {order.transfer_amount.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="text-danger fw-bold">
                          {order.total_amount.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="text-muted small">
                          {new Date(order.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
                    {/* Daily Expenses Section */}
          <div className="card shadow-sm p-4 mt-4 border-warning">
            <h4 className="text-dark fw-bold mb-3">Ghi Nhận Tiền Vốn / Chi Phí Nhập Hàng</h4>
            <form onSubmit={handleAddExpense} className="row g-2 mb-4">
              <div className="col-12 col-md-4">
                <input
                  type="number"
                  className="form-control"
                  placeholder="Số tiền chi (VD: 500000)"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Nội dung chi (VD: Lấy 15kg Xoài, Tiền túi bóng...)"
                  value={expenseNote}
                  onChange={(e) => setExpenseNote(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-2">
                <button type="submit" className="btn btn-warning w-100 fw-bold">
                  + Ghi Chi Phí
                </button>
              </div>
            </form>

            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-warning">
                  <tr>
                    <th>Nội Dung Khoản Chi</th>
                    <th>Số Tiền Chi</th>
                    <th>Thời Gian</th>
                    <th className="text-center">Xóa</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="text-center text-muted py-3">
                        Chưa có khoản chi phí nào trong ngày này.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="fw-semibold">{exp.note}</td>
                        <td className="text-danger fw-bold">{exp.amount.toLocaleString('vi-VN')} đ</td>
                        <td className="text-muted small">
                          {new Date(exp.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="text-center">
                          <button
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => handleDeleteExpense(exp.id)}
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {/* Bootstrap 5 Modal for Editing Fruit Information */}
      <div className="modal fade" id="editModal" tabIndex="-1" aria-labelledby="editModalLabel" aria-hidden="true">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
                <div className="modal-header bg-warning text-dark">
                  <h5 className="modal-title fw-bold" id="editModalLabel">Cập Nhật Thông Tin Trái Cây</h5>
                  <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <form onSubmit={handleUpdate}>
                  <div className="modal-body">
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Tên trái cây</label>
                      <input 
                        type="text" 
                        className="form-control" 
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Giá bán mới (đ/kg)</label>
                      <input 
                        type="number" 
                        className="form-control" 
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Số lượng kho mới (kg)</label>
                      <input 
                        type="number"
                        step="0.1" 
                        className="form-control" 
                        value={editStock}
                        onChange={(e) => setEditStock(e.target.value)}
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label fw-semibold">Mức cảnh báo riêng (kg)</label>
                      <input 
                        type="number"
                        step="0.1" 
                        className="form-control" 
                        placeholder={`Để trống để dùng mức chung (${globalThreshold} kg)`}
                        value={editLowStockThreshold}
                        onChange={(e) => setEditLowStockThreshold(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="modal-footer">
                    <button type="submit" className="btn btn-warning w-100 fw-bold" data-bs-dismiss="modal">
                      Cập Nhật
                    </button>
                    <button type="button" className="btn btn-secondary w-100 fw-bold" data-bs-dismiss="modal">
                      Đóng
                    </button>
                  </div>
                </form>
            </div>
          </div>
      </div>
    </div>
  );
}

export default App;
