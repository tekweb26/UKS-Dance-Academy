function ProtectedRoute({ children, allowedRoles }) {
    const token = localStorage.getItem("token");

    let user = null;

    try {
        user = JSON.parse(localStorage.getItem("user") || "null");
    } catch {
        user = null;
    }

    if (!token || !user) {
        return <Navigate to="/login" replace />;
    }

    if (!allowedRoles.includes(user.role)) {
        if (user.role === "admin") {
            return <Navigate to="/admin-dashboard" replace />;
        }

        if (user.role === "student") {
            return <Navigate to="/user-dashboard" replace />;
        }

        return <Navigate to="/login" replace />;
    }

    return children;
}