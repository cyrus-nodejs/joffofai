import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import axios, { API_ENDPOINTS } from "../config/api";

interface User {
  id: string;
  fullName: string;
  email: string;
  role?: "user" | "admin" | "moderator";
  firstName?: string;
  lastName?: string;
  profilePicture?: string;
}

interface AuthResponse {
  user: User;
  token?: string; // backend may send, but frontend ignores (cookie used)
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (fullName: string, email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // ✅ Attach credentials for all axios requests
  useEffect(() => {
    const interceptor = axios.interceptors.request.use(
      (config) => {
        config.withCredentials = true; // always send cookies
        return config;
      },
      (error) => Promise.reject(error)
    );

    return () => axios.interceptors.request.eject(interceptor);
  }, []);

  // ✅ Fetch current user session (based on cookie)
  const fetchCurrentUser = async () => {
    try {
      const response = await axios.get<AuthResponse>(API_ENDPOINTS.USERS.ME, {
        withCredentials: true,
      });
      if (response.data?.user) {
        setUser(response.data.user);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.warn("No active session:", err);
      setUser(null);
    }
  };

  // ✅ On mount: check session
  useEffect(() => {
    fetchCurrentUser().finally(() => setIsLoading(false));
  }, []);

  // ✅ Login
  const login = async (email: string, password: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const response = await axios.post<AuthResponse>(
        API_ENDPOINTS.AUTH.LOGIN,
        { email, password },
        { withCredentials: true }
      );

      if (response.data?.user) {
        setUser(response.data.user);
      }

      // 🔒 No need to store token manually; cookie set by backend
      setIsLoading(false);
      return true;
    } catch (err) {
      console.error("Login failed:", err);
      setUser(null);
      setIsLoading(false);
      return false;
    }
  };

  // ✅ Signup
  const signup = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    setIsLoading(true);
    try {
      const response = await axios.post<AuthResponse>(
        API_ENDPOINTS.AUTH.REGISTER,
        { name: fullName, email, password },
        { withCredentials: true }
      );

      if (response.data?.user) {
        setUser(response.data.user);
      }

      setIsLoading(false);
      return true;
    } catch (err) {
      console.error("Signup failed:", err);
      setUser(null);
      setIsLoading(false);
      return false;
    }
  };

  // ✅ Logout
  const logout = async () => {
    try {
      await axios.post(API_ENDPOINTS.AUTH.LOGOUT, {}, { withCredentials: true });
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      setUser(null);
    }
  };

  const value: AuthContextType = {
    user,
    login,
    signup,
    logout,
    isLoading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
