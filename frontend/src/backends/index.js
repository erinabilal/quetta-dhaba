import { MODE } from '../config';
import insecure from './insecure';
import secure from './secure';
export default MODE === 'secure' ? secure : insecure;
